"""Recalcula o score e o resumo de um incidente após uma nova denúncia entrar nele."""
import logging
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.core.geo import latitude_longitude
from app.models.incidente import Incidente
from app.services import clima as clima_service
from app.services import focos_satelite as focos_service
from app.services import ia as ia_fachada
from app.services import proximidade as proximidade_service
from app.services.ia.schemas import DadosResumo
from app.services.score_prioridade import EntradaScore, calcular_score

# Mesmos limiares de distância usados em score_prioridade._score_proximidade_sensivel,
# só para decidir se "casas" entra na lista de proximidade do resumo.
RAIO_PROXIMIDADE_SENSIVEL_M = 1000

logger = logging.getLogger(__name__)

# Limiares de score -> rótulo de prioridade, só para o texto do resumo
# (o score numérico em si, usado para ordenar o dashboard, não muda).
LIMIAR_PRIORIDADE_ALTA = 70
LIMIAR_PRIORIDADE_MEDIA = 40


def _rotular_prioridade(score: float) -> str:
    if score >= LIMIAR_PRIORIDADE_ALTA:
        return "alta"
    if score >= LIMIAR_PRIORIDADE_MEDIA:
        return "media"
    return "baixa"


def atualizar_incidente(db: Session, incidente: Incidente) -> None:
    latitude, longitude = latitude_longitude(incidente.centro)

    try:
        clima = clima_service.buscar_clima_atual(latitude, longitude)
        vento_kmh = float(clima.get("wind_speed_10m", 0))
        umidade_pct = float(clima.get("relative_humidity_2m", 0))
    except Exception:
        logger.warning("Falha ao buscar clima para incidente %s", incidente.id, exc_info=True)
        vento_kmh, umidade_pct = 0.0, 0.0

    tem_foco_proximo = focos_service.existe_foco_proximo(db, latitude, longitude)

    try:
        distancia_casa = proximidade_service.distancia_casa_mais_proxima(latitude, longitude)
    except Exception:
        logger.warning("Falha ao consultar Overpass para incidente %s", incidente.id, exc_info=True)
        distancia_casa = None

    score_detalhe = calcular_score(
        EntradaScore(
            n_denuncias=incidente.n_denuncias,
            tem_foco_satelite_proximo=tem_foco_proximo,
            velocidade_vento_kmh=vento_kmh,
            umidade_relativa_pct=umidade_pct,
            distancia_area_sensivel_m=distancia_casa,
        )
    )

    incidente.score = score_detalhe["total"]
    incidente.score_detalhe = score_detalhe

    distancia_foco = focos_service.distancia_foco_mais_proximo(db, latitude, longitude)
    minutos_desde_primeira = max(
        int((datetime.now(timezone.utc) - incidente.criado_em).total_seconds() // 60), 0
    )

    proximidade = []
    if distancia_casa is not None and distancia_casa <= RAIO_PROXIMIDADE_SENSIVEL_M:
        proximidade.append("casas")

    dados_resumo = DadosResumo(
        n_denuncias=incidente.n_denuncias,
        minutos_desde_primeira=minutos_desde_primeira,
        foco_satelite_distancia_m=distancia_foco,
        vento_kmh=vento_kmh,
        umidade_pct=umidade_pct,
        proximidade=proximidade,
        score=score_detalhe["total"],
        prioridade=_rotular_prioridade(score_detalhe["total"]),
    )
    incidente.resumo_ia = ia_fachada.gerar_resumo(dados_resumo)
