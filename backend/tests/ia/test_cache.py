import pytest

from app.services.ia import cache


@pytest.fixture(autouse=True)
def cache_dir_temporario(tmp_path, monkeypatch):
    monkeypatch.setattr(cache.settings, "ia_cache_dir", str(tmp_path))
    return tmp_path


def test_miss_quando_chave_nao_existe():
    assert cache.ler("chave-inexistente") is None


def test_escreve_e_le(cache_dir_temporario):
    dados = {"tipo": "fogo_ativo", "confianca": 0.8}
    cache.escrever("abc123", dados)
    assert cache.ler("abc123") == dados


def test_arquivo_corrompido_e_miss_nao_erro(cache_dir_temporario):
    caminho = cache_dir_temporario / "corrompido.json"
    caminho.write_text("{ isso não é json válido", encoding="utf-8")
    assert cache.ler("corrompido") is None


def test_escrita_e_atomica_nao_deixa_temp_apos_sucesso(cache_dir_temporario):
    cache.escrever("xyz", {"ok": True})
    arquivos = list(cache_dir_temporario.glob("*.tmp"))
    assert arquivos == []


def test_chave_triagem_e_deterministica():
    foto = b"bytes-da-foto"
    assert cache.chave_triagem(foto, "um texto") == cache.chave_triagem(foto, "um texto")


def test_chave_triagem_normaliza_texto():
    foto = b"bytes-da-foto"
    assert cache.chave_triagem(foto, "  Um Texto  ") == cache.chave_triagem(foto, "um texto")


def test_chave_triagem_muda_com_a_foto():
    assert cache.chave_triagem(b"foto1", "texto") != cache.chave_triagem(b"foto2", "texto")


def test_chave_resumo_e_deterministica():
    assert cache.chave_resumo('{"a": 1}') == cache.chave_resumo('{"a": 1}')
    assert cache.chave_resumo('{"a": 1}') != cache.chave_resumo('{"a": 2}')
