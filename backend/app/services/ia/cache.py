"""Cache em disco dos resultados da IA (seção 3.5 do plano).

Um arquivo JSON por chave, escrita atômica (arquivo temporário + rename).
Arquivo corrompido ou ilegível é tratado como cache miss, nunca como erro.
"""
import hashlib
import json
import os
import tempfile
from pathlib import Path

from app.config import settings


def _pasta_cache() -> Path:
    pasta = Path(settings.ia_cache_dir)
    pasta.mkdir(parents=True, exist_ok=True)
    return pasta


def chave_triagem(foto_bytes: bytes, texto: str | None) -> str:
    texto_normalizado = (texto or "").strip().lower()
    hasher = hashlib.sha256()
    hasher.update(foto_bytes)
    hasher.update(b"\x00")
    hasher.update(texto_normalizado.encode("utf-8"))
    return hasher.hexdigest()


def chave_resumo(json_canonico: str) -> str:
    return hashlib.sha256(json_canonico.encode("utf-8")).hexdigest()


def ler(chave: str) -> dict | None:
    caminho = _pasta_cache() / f"{chave}.json"
    if not caminho.exists():
        return None
    try:
        with caminho.open("r", encoding="utf-8") as arquivo:
            dados = json.load(arquivo)
    except (OSError, json.JSONDecodeError, UnicodeDecodeError):
        return None
    return dados if isinstance(dados, dict) else None


def escrever(chave: str, dados: dict) -> None:
    pasta = _pasta_cache()
    destino = pasta / f"{chave}.json"

    descritor, caminho_temp = tempfile.mkstemp(dir=pasta, prefix=f"{chave}.", suffix=".tmp")
    try:
        with os.fdopen(descritor, "w", encoding="utf-8") as arquivo_temp:
            json.dump(dados, arquivo_temp, ensure_ascii=False)
        os.replace(caminho_temp, destino)
    except Exception:
        if os.path.exists(caminho_temp):
            os.remove(caminho_temp)
        raise
