"""Consulta o Overpass API (OpenStreetMap) para achar a casa mais próxima de um ponto.

Usado para compor a "proximidade de áreas sensíveis" do score (distância até
a residência mais próxima) e a lista de proximidade do resumo. Falha de rede
nunca derruba o fluxo: retorna None, igual ao padrão de clima.py/focos_satelite.py.
"""
import math

import httpx

from app.config import settings

RAIO_BUSCA_METROS = 1000
TIMEOUT_S = 25

# Tags de building do OSM que representam residências (exclui industrial,
# retail, religioso, esportivo, etc. — "casas", não qualquer construção).
TAGS_RESIDENCIAIS = (
    "house",
    "residential",
    "detached",
    "semidetached_house",
    "terrace",
    "bungalow",
    "apartments",
    "farm",
)


def _distancia_haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    raio_terra_m = 6_371_000
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * raio_terra_m * math.asin(math.sqrt(a))


def _montar_query(latitude: float, longitude: float) -> str:
    filtro_tags = "|".join(TAGS_RESIDENCIAIS)
    return f"""
    [out:json][timeout:{TIMEOUT_S}];
    (
      node["building"~"^({filtro_tags})$"](around:{RAIO_BUSCA_METROS},{latitude},{longitude});
      way["building"~"^({filtro_tags})$"](around:{RAIO_BUSCA_METROS},{latitude},{longitude});
    );
    out center;
    """


def distancia_casa_mais_proxima(latitude: float, longitude: float) -> float | None:
    """Distância em metros até a residência mais próxima, ou None se não achar nenhuma no raio.

    Erros de rede/HTTP propagam (mesmo padrão de clima.py) — quem chama decide o fallback.
    """
    query = _montar_query(latitude, longitude)

    resposta = httpx.post(settings.overpass_base_url, data={"data": query}, timeout=TIMEOUT_S + 10)
    resposta.raise_for_status()
    elementos = resposta.json().get("elements", [])

    menor_distancia: float | None = None
    for elemento in elementos:
        lat_el = elemento.get("lat")
        lon_el = elemento.get("lon")
        if lat_el is None or lon_el is None:
            centro = elemento.get("center", {})
            lat_el, lon_el = centro.get("lat"), centro.get("lon")
        if lat_el is None or lon_el is None:
            continue

        distancia = _distancia_haversine_m(latitude, longitude, lat_el, lon_el)
        if menor_distancia is None or distancia < menor_distancia:
            menor_distancia = distancia

    return menor_distancia
