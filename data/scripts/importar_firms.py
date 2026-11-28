"""Importa focos de calor ativos (NASA FIRMS, VIIRS) para a área de Cotia.

Uso:
    python data/scripts/importar_firms.py

Requer FIRMS_MAP_KEY e DATABASE_URL no .env (veja .env.example).
Documentação da API: https://firms.modaps.eosdis.nasa.gov/api/area/

Consulta os dois sensores VIIRS atualmente ativos (NOAA-20 e NOAA-21).
VIIRS_SNPP_NRT foi testado e excluído por padrão — ver docs/decisoes.md:
em 2026-11-27 esse sensor estava com a ingestão NRT da NASA parada desde
2026-11-02 (~25 dias de atraso), então qualquer consulta aos últimos 1-5
dias dele vem sempre vazia. Antes de reativá-lo, confira
https://firms.modaps.eosdis.nasa.gov/api/data_availability/csv/{MAP_KEY}/ALL
para ver se o `max_date` já voltou a acompanhar o dia atual.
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
SENSORES = ["VIIRS_NOAA20_NRT", "VIIRS_NOAA21_NRT"]
DIAS = 1  # a API só aceita day_range entre 1 e 5


def buscar_focos() -> list[dict]:
    """Busca focos nos sensores VIIRS ativos e devolve a lista combinada.

    Cada item ganha a chave "sensor" com a fonte real de onde veio
    (não existe mais um único SENSOR fixo, já que consultamos mais de um).
    """
    focos = []
    for sensor in SENSORES:
        url = f"https://firms.modaps.eosdis.nasa.gov/api/area/csv/{FIRMS_MAP_KEY}/{sensor}/{COTIA_BBOX}/{DIAS}"
        resposta = httpx.get(url, timeout=30)
        resposta.raise_for_status()
        leitor = csv.DictReader(io.StringIO(resposta.text))
        for linha in leitor:
            linha["sensor"] = sensor
            focos.append(linha)
    return focos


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
                        foco["sensor"],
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
    print(f"{total} foco(s) de calor importados para Cotia (sensores: {', '.join(SENSORES)}).")
