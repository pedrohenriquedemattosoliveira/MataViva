import httpx
import pytest

from app.services import proximidade


class RespostaFalsa:
    def __init__(self, status_code=200, dados=None):
        self.status_code = status_code
        self._dados = dados or {}

    def json(self):
        return self._dados

    def raise_for_status(self):
        if self.status_code >= 400:
            raise httpx.HTTPStatusError("erro", request=None, response=httpx.Response(self.status_code))


def test_acha_a_mais_proxima_entre_varias(monkeypatch):
    # ponto de referência: -23.6039, -46.9186
    dados = {
        "elements": [
            {"lat": -23.6060, "lon": -46.9186},  # ~233m ao sul
            {"lat": -23.6041, "lon": -46.9186},  # ~22m ao sul (a mais próxima)
            {"center": {"lat": -23.6100, "lon": -46.9186}},  # bem mais longe
        ]
    }
    monkeypatch.setattr(httpx, "post", lambda *a, **k: RespostaFalsa(200, dados))

    distancia = proximidade.distancia_casa_mais_proxima(-23.6039, -46.9186)
    assert distancia is not None
    assert 15 <= distancia <= 30  # ~22m esperado


def test_sem_elementos_retorna_none(monkeypatch):
    monkeypatch.setattr(httpx, "post", lambda *a, **k: RespostaFalsa(200, {"elements": []}))
    assert proximidade.distancia_casa_mais_proxima(-23.6039, -46.9186) is None


def test_elemento_sem_coordenadas_e_ignorado(monkeypatch):
    dados = {"elements": [{"tags": {"building": "house"}}]}  # sem lat/lon nem center
    monkeypatch.setattr(httpx, "post", lambda *a, **k: RespostaFalsa(200, dados))
    assert proximidade.distancia_casa_mais_proxima(-23.6039, -46.9186) is None


def test_erro_http_propaga(monkeypatch):
    monkeypatch.setattr(httpx, "post", lambda *a, **k: RespostaFalsa(500, {}))
    with pytest.raises(httpx.HTTPStatusError):
        proximidade.distancia_casa_mais_proxima(-23.6039, -46.9186)


def test_erro_de_rede_propaga(monkeypatch):
    def levanta(*a, **k):
        raise httpx.ConnectTimeout("timeout")

    monkeypatch.setattr(httpx, "post", levanta)
    with pytest.raises(httpx.ConnectTimeout):
        proximidade.distancia_casa_mais_proxima(-23.6039, -46.9186)


def test_query_filtra_tags_residenciais_e_usa_raio_configurado():
    query = proximidade._montar_query(-23.6039, -46.9186)
    assert "house" in query
    assert "residential" in query
    assert f"around:{proximidade.RAIO_BUSCA_METROS}" in query
    assert "industrial" not in query
    assert "retail" not in query
