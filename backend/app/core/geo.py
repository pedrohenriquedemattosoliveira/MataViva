"""Helpers para converter entre colunas GEOGRAPHY (WKB) e latitude/longitude."""
from geoalchemy2.shape import to_shape


def latitude_longitude(geom) -> tuple[float, float]:
    ponto = to_shape(geom)
    return ponto.y, ponto.x
