"""Consulta focos de calor (FIRMS) já importados no banco, próximos a um ponto."""
from datetime import datetime, timedelta, timezone

from geoalchemy2 import Geography
from geoalchemy2.functions import ST_MakePoint, ST_SetSRID
from sqlalchemy import cast, func, select
from sqlalchemy.orm import Session

from app.models.foco_satelite import FocoSatelite

JANELA_HORAS_RELEVANTES = 6
RAIO_METROS_RELEVANTE = 1000


def existe_foco_proximo(db: Session, latitude: float, longitude: float) -> bool:
    ponto = cast(ST_SetSRID(ST_MakePoint(longitude, latitude), 4326), Geography)
    limite_tempo = datetime.now(timezone.utc) - timedelta(hours=JANELA_HORAS_RELEVANTES)

    existe = db.execute(
        select(FocoSatelite.id)
        .where(FocoSatelite.detectado_em >= limite_tempo)
        .where(func.ST_DWithin(FocoSatelite.geom, ponto, RAIO_METROS_RELEVANTE))
        .limit(1)
    ).first()
    return existe is not None
