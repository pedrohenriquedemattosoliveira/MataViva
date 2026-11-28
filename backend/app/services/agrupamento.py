"""Agrupamento de denúncias duplicatas por proximidade espacial e temporal.

Regra: duas denúncias pertencem ao mesmo incidente se estiverem a até
AGRUPAMENTO_RAIO_METROS metros uma da outra E dentro de uma janela de
AGRUPAMENTO_JANELA_MINUTOS minutos. Usa PostGIS (ST_DWithin em GEOGRAPHY).
"""
from datetime import datetime, timedelta

from geoalchemy2 import Geography
from geoalchemy2.functions import ST_MakePoint, ST_SetSRID
from sqlalchemy import cast, func, select
from sqlalchemy.orm import Session

from app.config import settings
from app.models.incidente import Incidente


def encontrar_ou_criar_incidente(db: Session, latitude: float, longitude: float, agora: datetime) -> Incidente:
    ponto = cast(ST_SetSRID(ST_MakePoint(longitude, latitude), 4326), Geography)
    janela_inicio = agora - timedelta(minutes=settings.agrupamento_janela_minutos)

    incidente_proximo = db.execute(
        select(Incidente)
        .where(Incidente.criado_em >= janela_inicio)
        .where(Incidente.status.in_(["nova", "em_deslocamento"]))
        .where(func.ST_DWithin(Incidente.centro, ponto, settings.agrupamento_raio_metros))
        .order_by(func.ST_Distance(Incidente.centro, ponto))
        .limit(1)
    ).scalar_one_or_none()

    if incidente_proximo is not None:
        incidente_proximo.n_denuncias += 1
        incidente_proximo.atualizado_em = agora
        return incidente_proximo

    novo_incidente = Incidente(
        centro=f"POINT({longitude} {latitude})",
        n_denuncias=1,
        status="nova",
    )
    db.add(novo_incidente)
    db.flush()
    return novo_incidente
