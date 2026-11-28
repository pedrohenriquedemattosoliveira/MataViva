"""Chamada de ponta a ponta da triagem por IA com uma foto, para testar
manualmente (fora dos testes automatizados com mock).

Uso:
    python backend/scripts/teste_ia_manual.py <caminho_da_foto> ["descrição opcional"]

Sem argumentos, usa a primeira foto de data/fotos_teste/.
"""
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import settings  # noqa: E402
from app.services import ia as ia_fachada  # noqa: E402

PASTA_FOTOS_TESTE = Path(__file__).resolve().parent.parent.parent / "data" / "fotos_teste"


def main() -> None:
    if len(sys.argv) >= 2:
        caminho_foto = sys.argv[1]
        descricao = sys.argv[2] if len(sys.argv) >= 3 else ""
    else:
        candidatas = sorted(PASTA_FOTOS_TESTE.glob("*.jpg"))
        if not candidatas:
            print(f"Nenhuma foto de teste encontrada em {PASTA_FOTOS_TESTE} e nenhum caminho foi passado.")
            sys.exit(1)
        caminho_foto = str(candidatas[0])
        descricao = ""

    print(f"IA_BACKEND={settings.ia_backend}  IA_MODO={settings.ia_modo}")
    print(f"foto: {caminho_foto}")
    print(f"descrição: {descricao or '(vazia)'}\n")

    inicio = time.time()
    resultado = ia_fachada.analisar_foto(caminho_foto, descricao)
    duracao = time.time() - inicio

    print(f"e_incendio    : {resultado.e_incendio}")
    print(f"tipo          : {resultado.tipo}")
    print(f"confianca     : {resultado.confianca}")
    print(f"justificativa : {resultado.justificativa}")
    print(f"origem        : {resultado.origem}")
    print(f"tempo         : {duracao:.1f}s")


if __name__ == "__main__":
    main()
