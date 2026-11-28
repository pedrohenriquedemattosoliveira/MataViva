"""Recalcula o score e o resumo de um incidente após uma nova denúncia entrar nele."""
import logging
from collections import Counter

from sqlalchemy.orm import Session

from app.core.geo import latitude_longitude
from app.models.incidente import Incidente
from app.services import clima as clima_service
from app.services import focos_satelite as focos_service
from app.services import resumo_ia as resumo_service
from app.services.score_prioridade import EntradaScore, calcular_score

logger = logging.getLogger(__name__)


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

    score_detalhe = calcular_score(
        EntradaScore(
            n_denuncias=incidente.n_denuncias,
            tem_foco_satelite_proximo=tem_foco_proximo,
            velocidade_vento_kmh=vento_kmh,
            umidade_relativa_pct=umidade_pct,
            distancia_area_sensivel_m=None,  # TODO: cruzar com OSM/Overpass (fora do MVP)
        )
    )

    incidente.score = score_detalhe["total"]
    incidente.score_detalhe = score_detalhe

    tipos = Counter(d.tipo_ia or d.tipo_informado for d in incidente.denuncias if (d.tipo_ia or d.tipo_informado))
    tipo_predominante = tipos.most_common(1)[0][0] if tipos else "indeterminado"

    try:
        incidente.resumo_ia = resumo_service.gerar_resumo(
            n_denuncias=incidente.n_denuncias,
            score=score_detalhe["total"],
            score_detalhe=score_detalhe,
            tipo_predominante=tipo_predominante,
            tem_foco_satelite=tem_foco_proximo,
            vento_kmh=vento_kmh,
            umidade_pct=umidade_pct,
        )
    except Exception:
        logger.warning("Falha ao gerar resumo IA para incidente %s", incidente.id, exc_info=True)
