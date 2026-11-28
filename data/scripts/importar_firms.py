"""Importa focos de calor ativos (NASA FIRMS, VIIRS) para a área de Cotia.

Uso:
    python data/scripts/importar_firms.py

Requer FIRMS_MAP_KEY e DATABASE_URL no .env (veja .env.example).
Documentação da API: https://firms.modaps.eosdis.nasa.gov/api/area/
"""
import csv
import io
import os
from datetime import datetime, timezone

import httpx
import psycopg2

FIRMS_MAP_KEY = os.environ["FIRMS_MAP_KEY"]
DATABASE_URL = os.environ["DATABASE_URL"].replace("postgresql+psycopg2://", "postgresql://")

# Bounding box aproximado do município de Cotia (SP): west,south,east,north
COTIA_BBOX = "-47.05,-23.70,-46.80,-23.50"
SENSOR = "VIIRS_SNPP_NRT"
DIAS = 1

FIRMS_URL = (
    f"https://firms.modaps.eosdis.nasa.gov/api/area/csv/"
    f"{FIRMS_MAP_KEY}/{SENSOR}/{COTIA_BBOX}/{DIAS}"
)


def buscar_focos() -> list[dict]:
    resposta = httpx.get(FIRMS_URL, timeout=30)
    resposta.raise_for_status()
    leitor = csv.DictReader(io.StringIO(resposta.text))
    return list(leitor)


def inserir_focos(focos: list[dict]) -> int:
    if not focos:
        return 0

    conexao = psycopg2.connect(DATABASE_URL)
    try:
        with conexao, conexao.cursor() as cursor:
            total = 0
            for foco in focos:
                detectado_em = datetime.strptime(
                    f"{foco['acq_date']} {foco['acq_time']}", "%Y-%m-%d %H%M"
                ).replace(tzinfo=timezone.utc)
                cursor.execute(
                    """
                    INSERT INTO focos_satelite (detectado_em, geom, fonte, confianca, frp)
                    VALUES (%s, ST_SetSRID(ST_MakePoint(%s, %s), 4326)::geography, %s, %s, %s)
                    """,
                    (
                        detectado_em,
                        float(foco["longitude"]),
                        float(foco["latitude"]),
                        SENSOR,
                        foco.get("confidence"),
                        float(foco.get("frp", 0) or 0),
                    ),
                )
                total += 1
            return total
    finally:
        conexao.close()


if __name__ == "__main__":
    focos = buscar_focos()
    total = inserir_focos(focos)
    print(f"{total} focos de calor importados para Cotia.")
