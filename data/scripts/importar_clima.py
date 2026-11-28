"""Busca dados de clima atual (vento, umidade, temperatura) via Open-Meteo
para um ponto (latitude/longitude) em Cotia. Usado pelo backend como
referência/offline; em produção o backend chama a API diretamente
(veja backend/app/services/clima.py).

Uso:
    python data/scripts/importar_clima.py -23.6039 -46.9186
"""
import os
import sys

import httpx

OPEN_METEO_BASE_URL = os.environ.get("OPEN_METEO_BASE_URL", "https://api.open-meteo.com/v1/forecast")


def buscar_clima(latitude: float, longitude: float) -> dict:
    parametros = {
        "latitude": latitude,
        "longitude": longitude,
        "current": "temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m",
        "timezone": "America/Sao_Paulo",
    }
    resposta = httpx.get(OPEN_METEO_BASE_URL, params=parametros, timeout=15)
    resposta.raise_for_status()
    return resposta.json()["current"]


if __name__ == "__main__":
    lat = float(sys.argv[1]) if len(sys.argv) > 1 else -23.6039
    lon = float(sys.argv[2]) if len(sys.argv) > 2 else -46.9186
    clima = buscar_clima(lat, lon)
    print(clima)
