"""Roda a triagem de todas as fotos em data/fotos_teste/ e preenche o cache
da camada de IA, para a demo poder rodar com IA_MODO=cache_only (sem rede,
sem depender do CLI estar instalado na máquina da apresentação).

Uso:
    python backend/scripts/precalcular_demo.py

Lê os casos (foto + descrição) de data/fotos_teste/casos.json. Fotos nessa
pasta sem entrada em casos.json são processadas com descrição vazia.
"""
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.services import ia as ia_fachada  # noqa: E402

PASTA_FOTOS_TESTE = Path(__file__).resolve().parent.parent.parent / "data" / "fotos_teste"
ARQUIVO_CASOS = PASTA_FOTOS_TESTE / "casos.json"


def _carregar_casos() -> list[dict]:
    if not ARQUIVO_CASOS.exists():
        return []
    with ARQUIVO_CASOS.open("r", encoding="utf-8") as arquivo:
        return json.load(arquivo)


def main() -> None:
    casos = _carregar_casos()
    descricao_por_arquivo = {caso["arquivo"]: caso.get("descricao", "") for caso in casos}

    fotos = sorted(
        p for p in PASTA_FOTOS_TESTE.glob("*") if p.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp")
    )

    if not fotos:
        print(f"Nenhuma foto encontrada em {PASTA_FOTOS_TESTE}.")
        return

    print(f"Pré-calculando triagem de {len(fotos)} foto(s)...\n")

    for foto in fotos:
        descricao = descricao_por_arquivo.get(foto.name, "")
        inicio = time.time()
        resultado = ia_fachada.analisar_foto(str(foto), descricao)
        duracao = time.time() - inicio

        print(f"{foto.name}")
        print(f"  descrição usada : {descricao or '(vazia)'}")
        print(f"  tipo            : {resultado.tipo}")
        print(f"  e_incendio      : {resultado.e_incendio}")
        print(f"  confianca       : {resultado.confianca}")
        print(f"  origem          : {resultado.origem}")
        print(f"  justificativa   : {resultado.justificativa}")
        print(f"  tempo           : {duracao:.1f}s\n")

    print("Pré-cálculo concluído. Rode com IA_MODO=cache_only para usar só o cache.")


if __name__ == "__main__":
    main()
