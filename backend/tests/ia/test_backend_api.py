from types import SimpleNamespace

import pytest

from app.services.ia import backend_api as modulo
from app.services.ia.backend_api import BackendAPI
from app.services.ia.base import ErroBackendIA
from app.services.ia.schemas import DadosResumo


class ClienteFalso:
    def __init__(self, textos_resposta):
        self._textos = list(textos_resposta)
        self.messages = SimpleNamespace(create=self._create)

    def _create(self, **kwargs):
        if not self._textos:
            raise RuntimeError("sem mais respostas configuradas")
        texto = self._textos.pop(0)
        if isinstance(texto, Exception):
            raise texto
        return SimpleNamespace(content=[SimpleNamespace(text=texto)])


@pytest.fixture(autouse=True)
def limpa_cliente_singleton(monkeypatch):
    monkeypatch.setattr(modulo, "_cliente", None)
    monkeypatch.setattr(modulo.settings, "ia_max_tentativas", 2)


def test_triagem_sucesso(monkeypatch, tmp_path):
    foto = tmp_path / "foto.jpg"
    foto.write_bytes(b"fake-bytes")

    texto_json = '{"e_incendio": true, "tipo": "fumaca", "confianca": 0.6, "justificativa": "fumaça ao longe"}'
    monkeypatch.setattr(modulo, "_get_cliente", lambda: ClienteFalso([texto_json]))

    resultado = BackendAPI().triagem(str(foto), "vi fumaça")
    assert resultado.tipo == "fumaca"
    assert resultado.origem == "api"


def test_triagem_arquivo_inexistente_levanta_erro():
    with pytest.raises(ErroBackendIA):
        BackendAPI().triagem("C:/caminho/que/nao/existe.jpg", "texto")


def test_triagem_retentativa_apos_json_invalido(monkeypatch, tmp_path):
    foto = tmp_path / "foto.jpg"
    foto.write_bytes(b"fake-bytes")

    texto_json = '{"e_incendio": false, "tipo": "nao_e_incendio", "confianca": 0.8, "justificativa": "céu azul"}'
    cliente = ClienteFalso(["isso não é JSON", texto_json])
    monkeypatch.setattr(modulo, "_get_cliente", lambda: cliente)

    resultado = BackendAPI().triagem(str(foto), "texto")
    assert resultado.tipo == "nao_e_incendio"


def test_triagem_excecao_de_rede_esgota_tentativas(monkeypatch, tmp_path):
    foto = tmp_path / "foto.jpg"
    foto.write_bytes(b"fake-bytes")

    cliente = ClienteFalso([RuntimeError("timeout de rede"), RuntimeError("timeout de rede")])
    monkeypatch.setattr(modulo, "_get_cliente", lambda: cliente)

    with pytest.raises(ErroBackendIA):
        BackendAPI().triagem(str(foto), "texto")


def test_resumo_sucesso(monkeypatch):
    monkeypatch.setattr(modulo, "_get_cliente", lambda: ClienteFalso(["3 denúncias, score 72."]))

    dados = DadosResumo(n_denuncias=3, minutos_desde_primeira=10, score=72.0, prioridade="alta")
    resumo = BackendAPI().resumo(dados)
    assert "3 denúncias" in resumo


def test_resumo_excecao_esgota_tentativas(monkeypatch):
    cliente = ClienteFalso([RuntimeError("falhou"), RuntimeError("falhou")])
    monkeypatch.setattr(modulo, "_get_cliente", lambda: cliente)

    dados = DadosResumo(n_denuncias=1, minutos_desde_primeira=5, score=10.0, prioridade="baixa")
    with pytest.raises(ErroBackendIA):
        BackendAPI().resumo(dados)
