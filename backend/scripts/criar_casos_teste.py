"""Cria incidentes de teste com prioridade variada (baixa/média/alta/máxima),
pra poder testar a ordenação e os indicadores do dashboard sem depender de
condições que são difíceis de simular de verdade (foco de satélite real,
vento forte, várias denúncias independentes na mesma hora).

Usa a mesma fórmula de score do app (score_prioridade.calcular_score), só
que com entradas de clima/proximidade escolhidas à mão em vez de consultar
APIs externas (Open-Meteo, Overpass) — resultado determinístico e instantâneo,
sem depender da camada de IA nem da rede.

Uso:
    python backend/scripts/criar_casos_teste.py [--limpar]

--limpar remove os incidentes de teste criados por uma execução anterior
deste script (identificados pelo marcador "[TESTE]" na descrição da
denúncia) antes de criar os novos.
"""
import shutil
import sys
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import settings  # noqa: E402
from app.database import SessionLocal  # noqa: E402
from app.models.denuncia import Denuncia  # noqa: E402
from app.models.foco_satelite import FocoSatelite  # noqa: E402
from app.models.incidente import Incidente  # noqa: E402
from app.services.score_prioridade import EntradaScore, calcular_score  # noqa: E402

PASTA_FOTOS_TESTE = Path(__file__).resolve().parent.parent.parent / "data" / "fotos_teste"
MARCADOR_TESTE = "[TESTE]"
FONTE_FOCO_TESTE = "TESTE_MANUAL"


@dataclass
class CasoTeste:
    rotulo: str
    latitude: float
    longitude: float
    n_denuncias: int
    tem_foco: bool
    vento_kmh: float
    umidade_pct: float
    distancia_sensivel_m: float | None
    status: str
    foto: str
    descricao: str


CASOS = [
    CasoTeste(
        rotulo="Baixa prioridade",
        latitude=-23.5750,
        longitude=-46.8450,
        n_denuncias=2,
        tem_foco=False,
        vento_kmh=8,
        umidade_pct=55,
        distancia_sensivel_m=800,
        status="nova",
        foto="neblina_floresta.jpg",
        descricao=f"{MARCADOR_TESTE} Fumaça fraca vista à distância, sem confirmação de foco de calor.",
    ),
    CasoTeste(
        rotulo="Média prioridade",
        latitude=-23.6350,
        longitude=-46.9550,
        n_denuncias=4,
        tem_foco=False,
        vento_kmh=12,
        umidade_pct=30,
        distancia_sensivel_m=600,
        status="em_deslocamento",
        foto="fumaca_incendio_floresta.jpg",
        descricao=f"{MARCADOR_TESTE} Vários moradores reportaram fumaça densa na mesma região.",
    ),
    CasoTeste(
        rotulo="Alta prioridade",
        latitude=-23.5950,
        longitude=-46.8900,
        n_denuncias=5,
        tem_foco=True,
        vento_kmh=28,
        umidade_pct=30,
        distancia_sensivel_m=400,
        status="nova",
        foto="fogo_real_vegetacao.jpg",
        descricao=f"{MARCADOR_TESTE} Foco confirmado por satélite, vento forte, perto de residências.",
    ),
    CasoTeste(
        rotulo="Prioridade máxima",
        latitude=-23.6050,
        longitude=-47.0100,
        n_denuncias=6,
        tem_foco=True,
        vento_kmh=45,
        umidade_pct=12,
        distancia_sensivel_m=100,
        status="nova",
        foto="fogo_simulado.jpg",
        descricao=f"{MARCADOR_TESTE} Múltiplas denúncias, foco de satélite e vento extremo muito perto de casas.",
    ),
]


def _copiar_foto(nome_arquivo: str) -> str:
    origem = PASTA_FOTOS_TESTE / nome_arquivo
    destino_dir = Path(settings.upload_dir)
    destino_dir.mkdir(parents=True, exist_ok=True)
    destino = destino_dir / f"{uuid.uuid4()}_{nome_arquivo}"
    if origem.exists():
        shutil.copy(origem, destino)
    return str(destino)


def _limpar(db):
    denuncias_teste = db.query(Denuncia).filter(Denuncia.descricao.like(f"{MARCADOR_TESTE}%")).all()
    incidentes_ids = {d.incidente_id for d in denuncias_teste if d.incidente_id}

    for denuncia in denuncias_teste:
        db.delete(denuncia)
    if incidentes_ids:
        db.query(Incidente).filter(Incidente.id.in_(incidentes_ids)).delete(synchronize_session=False)
    db.query(FocoSatelite).filter(FocoSatelite.fonte == FONTE_FOCO_TESTE).delete()
    db.commit()
    print(f"Removidos {len(denuncias_teste)} denúncia(s) e {len(incidentes_ids)} incidente(s) de teste anteriores.\n")


def main() -> None:
    db = SessionLocal()
    try:
        if "--limpar" in sys.argv:
            _limpar(db)

        agora = datetime.now(timezone.utc)

        for caso in CASOS:
            incidente = Incidente(
                centro=f"POINT({caso.longitude} {caso.latitude})",
                n_denuncias=caso.n_denuncias,
                status=caso.status,
            )
            db.add(incidente)
            db.flush()

            for i in range(caso.n_denuncias):
                # pequeno jitter pra não empilhar todas as denúncias no mesmo
                # ponto exato no mapa, mas ainda dentro do raio de agrupamento
                deslocamento = i * 0.0003
                db.add(
                    Denuncia(
                        geom=f"POINT({caso.longitude + deslocamento} {caso.latitude + deslocamento})",
                        foto_path=_copiar_foto(caso.foto),
                        tipo_informado="vegetacao",
                        descricao=caso.descricao,
                        e_incendio=True,
                        tipo_ia="vegetacao",
                        confianca=0.9,
                        justificativa="Classificação de teste (script de seed) — não passou pela IA real.",
                        incidente_id=incidente.id,
                        status="nova",
                        criado_em=agora,
                    )
                )

            if caso.tem_foco:
                db.add(
                    FocoSatelite(
                        detectado_em=agora - timedelta(hours=1),
                        geom=f"POINT({caso.longitude} {caso.latitude})",
                        fonte=FONTE_FOCO_TESTE,
                        confianca="h",
                        frp=35.0,
                    )
                )

            score_detalhe = calcular_score(
                EntradaScore(
                    n_denuncias=caso.n_denuncias,
                    tem_foco_satelite_proximo=caso.tem_foco,
                    velocidade_vento_kmh=caso.vento_kmh,
                    umidade_relativa_pct=caso.umidade_pct,
                    distancia_area_sensivel_m=caso.distancia_sensivel_m,
                )
            )
            incidente.score = score_detalhe["total"]
            incidente.score_detalhe = score_detalhe
            incidente.resumo_ia = (
                f"[Caso de teste: {caso.rotulo}] {caso.n_denuncias} denúncia(s) agrupada(s) nesta região. "
                f"Foco de satélite {'confirmado' if caso.tem_foco else 'não detectado'} nas proximidades. "
                f"Vento de {caso.vento_kmh:.0f} km/h, umidade relativa de {caso.umidade_pct:.0f}%. "
                f"Score calculado pela regra de prioridade: {score_detalhe['total']:.0f}/100."
            )

            db.flush()
            print(f"Incidente #{incidente.id} criado — {caso.rotulo} — score {score_detalhe['total']:.0f}/100")

        db.commit()
        print("\nCasos de teste criados. Abra o dashboard para ver a lista ordenada por prioridade e os indicadores.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
