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


def distancia_foco_mais_proximo(db: Session, latitude: float, longitude: float) -> float | None:
    """Distância em metros até o foco de calor recente mais próximo (ou None se não houver nenhum).

    Usado só para compor o card de resumo (DadosResumo.foco_satelite_distancia_m);
    não entra no score (que usa `existe_foco_proximo`, acima, inalterado).
    """
    ponto = cast(ST_SetSRID(ST_MakePoint(longitude, latitude), 4326), Geography)
    limite_tempo = datetime.now(timezone.utc) - timedelta(hours=JANELA_HORAS_RELEVANTES)

    distancia = db.execute(
        select(func.ST_Distance(FocoSatelite.geom, ponto))
        .where(FocoSatelite.detectado_em >= limite_tempo)
        .order_by(func.ST_Distance(FocoSatelite.geom, ponto))
        .limit(1)
    ).scalar()
    return float(distancia) if distancia is not None else None
