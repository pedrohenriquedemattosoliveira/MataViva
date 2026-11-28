import pytest

from app.services import ia as fachada
from app.services.ia.base import ErroBackendIA
from app.services.ia.schemas import DadosResumo, TriagemResultado


class BackendFalso:
    def __init__(self, resultado_triagem=None, erro_triagem=None, resumo_texto=None, erro_resumo=None):
        self._resultado_triagem = resultado_triagem
        self._erro_triagem = erro_triagem
        self._resumo_texto = resumo_texto
        self._erro_resumo = erro_resumo
        self.chamadas_triagem = 0
        self.chamadas_resumo = 0

    def triagem(self, foto_path, texto):
        self.chamadas_triagem += 1
        if self._erro_triagem:
            raise self._erro_triagem
        return self._resultado_triagem

    def resumo(self, dados):
        self.chamadas_resumo += 1
        if self._erro_resumo:
            raise self._erro_resumo
        return self._resumo_texto


@pytest.fixture(autouse=True)
def ambiente_isolado(monkeypatch, tmp_path):
    monkeypatch.setattr(fachada.settings, "ia_cache_dir", str(tmp_path))
    monkeypatch.setattr(fachada.settings, "ia_modo", "normal")
    return tmp_path


@pytest.fixture
def foto(tmp_path):
    caminho = tmp_path / "foto.jpg"
    caminho.write_bytes(b"bytes-da-foto")
    return str(caminho)


def _resultado_ok():
    return TriagemResultado(e_incendio=True, tipo="fogo_ativo", confianca=0.9, justificativa="x", origem="claude_code")


def test_analisar_foto_chama_backend_e_grava_cache(monkeypatch, foto):
    backend = BackendFalso(resultado_triagem=_resultado_ok())
    monkeypatch.setattr(fachada, "_obter_backend", lambda: backend)

    resultado = fachada.analisar_foto(foto, "texto")
    assert resultado.tipo == "fogo_ativo"
    assert backend.chamadas_triagem == 1

    # segunda chamada: deve vir do cache, sem chamar o backend de novo
    resultado2 = fachada.analisar_foto(foto, "texto")
    assert resultado2.origem == "cache"
    assert backend.chamadas_triagem == 1


def test_analisar_foto_backend_falha_cai_para_fallback(monkeypatch, foto):
    backend = BackendFalso(erro_triagem=ErroBackendIA("falhou"))
    monkeypatch.setattr(fachada, "_obter_backend", lambda: backend)

    resultado = fachada.analisar_foto(foto, "texto")
    assert resultado.tipo == "indeterminado"
    assert resultado.confianca == 0.0
    assert resultado.origem == "fallback"


def test_analisar_foto_excecao_inesperada_nao_sobe(monkeypatch, foto):
    backend = BackendFalso(erro_triagem=RuntimeError("explodiu"))
    monkeypatch.setattr(fachada, "_obter_backend", lambda: backend)

    resultado = fachada.analisar_foto(foto, "texto")
    assert resultado.origem == "fallback"


def test_analisar_foto_cache_only_sem_cache_retorna_fallback(monkeypatch, foto):
    monkeypatch.setattr(fachada.settings, "ia_modo", "cache_only")
    backend = BackendFalso(resultado_triagem=_resultado_ok())
    monkeypatch.setattr(fachada, "_obter_backend", lambda: backend)

    resultado = fachada.analisar_foto(foto, "texto")
    assert resultado.origem == "fallback"
    assert backend.chamadas_triagem == 0  # nunca deve chamar o backend em cache_only


def test_analisar_foto_cache_only_com_cache_funciona(monkeypatch, foto):
    backend = BackendFalso(resultado_triagem=_resultado_ok())
    monkeypatch.setattr(fachada, "_obter_backend", lambda: backend)
    fachada.analisar_foto(foto, "texto")  # popula o cache em modo normal

    monkeypatch.setattr(fachada.settings, "ia_modo", "cache_only")
    resultado = fachada.analisar_foto(foto, "texto")
    assert resultado.origem == "cache"
    assert backend.chamadas_triagem == 1  # não chamou de novo


def test_analisar_foto_sem_arquivo_retorna_fallback():
    resultado = fachada.analisar_foto("C:/nao/existe.jpg", "texto")
    assert resultado.origem == "fallback"


def test_gerar_resumo_chama_backend_e_grava_cache(monkeypatch):
    backend = BackendFalso(resumo_texto="3 denúncias, score 72.")
    monkeypatch.setattr(fachada, "_obter_backend", lambda: backend)

    dados = DadosResumo(n_denuncias=3, minutos_desde_primeira=10, score=72.0, prioridade="alta")
    resumo = fachada.gerar_resumo(dados)
    assert resumo == "3 denúncias, score 72."
    assert backend.chamadas_resumo == 1

    resumo2 = fachada.gerar_resumo(dados)
    assert resumo2 == resumo
    assert backend.chamadas_resumo == 1  # veio do cache


def test_gerar_resumo_backend_falha_cai_para_fallback(monkeypatch):
    backend = BackendFalso(erro_resumo=ErroBackendIA("falhou"))
    monkeypatch.setattr(fachada, "_obter_backend", lambda: backend)

    dados = DadosResumo(n_denuncias=1, minutos_desde_primeira=5, score=10.0, prioridade="baixa")
    resumo = fachada.gerar_resumo(dados)
    assert resumo == fachada.RESUMO_FALLBACK


def test_gerar_resumo_cache_only_sem_cache_retorna_fallback(monkeypatch):
    monkeypatch.setattr(fachada.settings, "ia_modo", "cache_only")
    backend = BackendFalso(resumo_texto="não deveria chegar aqui")
    monkeypatch.setattr(fachada, "_obter_backend", lambda: backend)

    dados = DadosResumo(n_denuncias=1, minutos_desde_primeira=5, score=10.0, prioridade="baixa")
    resumo = fachada.gerar_resumo(dados)
    assert resumo == fachada.RESUMO_FALLBACK
    assert backend.chamadas_resumo == 0
