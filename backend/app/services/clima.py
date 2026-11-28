"""Cliente do Open-Meteo: vento, umidade e temperatura atuais para um ponto."""
import httpx

from app.config import settings


def buscar_clima_atual(latitude: float, longitude: float) -> dict:
    parametros = {
        "latitude": latitude,
        "longitude": longitude,
        "current": "temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m",
        "wind_speed_unit": "kmh",  # explícito: score_prioridade.py espera km/h
        "timezone": "America/Sao_Paulo",
    }
    with httpx.Client(timeout=10) as client:
        resposta = client.get(settings.open_meteo_base_url, params=parametros)
        resposta.raise_for_status()
        return resposta.json()["current"]
