"""Baixa focos de calor HISTÓRICOS do INPE (Programa Queimadas) e importa os
que caem em Cotia (SP) para a tabela focos_satelite — usado para popular o
mapa de calor com dados reais mesmo quando não há incêndio ativo agora.

Fonte: arquivos anuais "focos_br_ref_<ANO>.zip" (Brasil inteiro, todo o
histórico, satélite de referência), disponíveis sem autenticação em
https://dataserver-coids.inpe.br/queimadas/queimadas/focos/csv/anual/Brasil_sat_ref/
Cada CSV já vem com a coluna "municipio", então filtramos por "COTIA"
localmente — não existe filtro por município/bbox na própria INPE, então
baixamos o Brasil inteiro (um ano por vez, ~5-10MB cada) e descartamos o
resto. Ver docs/decisoes.md para detalhes (encoding, volume por ano, etc.).

Uso:
    python data/scripts/importar_historico_inpe.py              # 2015-2024
    python data/scripts/importar_historico_inpe.py 2020 2021     # anos específicos

Requer DATABASE_URL no .env. Idempotente: antes de inserir os focos de um
ano, remove os que já tinham sido importados daquele ano (fonte=INPE_BR_REF),
então rodar de novo não duplica.
"""
import csv
import io
import os
import sys
import unicodedata
import zipfile
from datetime import datetime, timezone

import httpx
import psycopg2

DATABASE_URL = os.environ["DATABASE_URL"].replace("postgresql+psycopg2://", "postgresql://")

MUNICIPIO_ALVO = "COTIA"
FONTE = "INPE_BR_REF"
URL_BASE = "https://dataserver-coids.inpe.br/queimadas/queimadas/focos/csv/anual/Brasil_sat_ref"
ANOS_PADRAO = range(2015, 2025)  # 2015-2024; arquivos vão de 2003 até o ano corrente


def _normalizar(texto: str) -> str:
    sem_acento = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode("ascii")
    return sem_acento.strip().upper()


def baixar_e_filtrar_ano(ano: int) -> list[dict]:
    url = f"{URL_BASE}/focos_br_ref_{ano}.zip"
    resposta = httpx.get(url, timeout=120, follow_redirects=True)
    resposta.raise_for_status()

    with zipfile.ZipFile(io.BytesIO(resposta.content)) as arquivo_zip:
        nome_csv = arquivo_zip.namelist()[0]
        conteudo = arquivo_zip.read(nome_csv).decode("utf-8")

    leitor = csv.DictReader(io.StringIO(conteudo))
    return [linha for linha in leitor if _normalizar(linha["municipio"]) == MUNICIPIO_ALVO]


def inserir_focos(ano: int, focos: list[dict]) -> int:
    conexao = psycopg2.connect(DATABASE_URL)
    try:
        with conexao, conexao.cursor() as cursor:
            cursor.execute(
                """
                DELETE FROM focos_satelite
                WHERE fonte = %s
                  AND detectado_em >= %s AND detectado_em < %s
                """,
                (FONTE, f"{ano}-01-01", f"{ano + 1}-01-01"),
            )

            for foco in focos:
                detectado_em = datetime.strptime(foco["data_pas"], "%Y-%m-%d %H:%M:%S").replace(
                    tzinfo=timezone.utc
                )
                cursor.execute(
                    """
                    INSERT INTO focos_satelite (detectado_em, geom, fonte, confianca, frp)
                    VALUES (%s, ST_SetSRID(ST_MakePoint(%s, %s), 4326)::geography, %s, NULL, NULL)
                    """,
                    (detectado_em, float(foco["lon"]), float(foco["lat"]), FONTE),
                )
            return len(focos)
    finally:
        conexao.close()


def main() -> None:
    anos = [int(a) for a in sys.argv[1:]] if len(sys.argv) > 1 else list(ANOS_PADRAO)

    total_geral = 0
    for ano in anos:
        focos = baixar_e_filtrar_ano(ano)
        total = inserir_focos(ano, focos)
        total_geral += total
        print(f"{ano}: {total} foco(s) em Cotia importado(s).")

    print(f"\nTotal importado: {total_geral} foco(s) histórico(s) em Cotia ({anos[0]}-{anos[-1]}).")


if __name__ == "__main__":
    main()
