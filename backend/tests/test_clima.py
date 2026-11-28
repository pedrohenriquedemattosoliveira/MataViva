import httpx
import pytest

from app.services import clima


class RespostaFalsa:
    def __init__(self, status_code=200, dados=None):
        self.status_code = status_code
        self._dados = dados or {}

    def json(self):
        return self._dados

    def raise_for_status(self):
        if self.status_code >= 400:
            raise httpx.HTTPStatusError("erro", request=None, response=httpx.Response(self.status_code))


class ClienteFalso:
    def __init__(self, resposta=None, excecao=None):
        self._resposta = resposta
        self._excecao = excecao

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def get(self, *args, **kwargs):
        if self._excecao:
            raise self._excecao
        return self._resposta


def test_buscar_clima_atual_sucesso(monkeypatch):
    dados = {
        "current": {
            "temperature_2m": 24.5,
            "relative_humidity_2m": 40,
            "wind_speed_10m": 18.0,
            "wind_direction_10m": 200,
        }
    }
    monkeypatch.setattr(httpx, "Client", lambda *a, **k: ClienteFalso(resposta=RespostaFalsa(200, dados)))

    resultado = clima.buscar_clima_atual(-23.6039, -46.9186)
    assert resultado["temperature_2m"] == 24.5
    assert resultado["wind_speed_10m"] == 18.0


def test_buscar_clima_atual_usa_unidade_kmh_e_coordenadas_corretas(monkeypatch):
    chamadas = []

    class ClienteCaptura(ClienteFalso):
        def get(self, url, params=None, **kwargs):
            chamadas.append(params)
            return RespostaFalsa(200, {"current": {}})

    monkeypatch.setattr(httpx, "Client", lambda *a, **k: ClienteCaptura())
    clima.buscar_clima_atual(-23.6, -46.9)

    params = chamadas[0]
    assert params["latitude"] == -23.6
    assert params["longitude"] == -46.9
    assert params["wind_speed_unit"] == "kmh"


def test_buscar_clima_atual_http_erro_propaga(monkeypatch):
    monkeypatch.setattr(httpx, "Client", lambda *a, **k: ClienteFalso(resposta=RespostaFalsa(400, {})))

    with pytest.raises(httpx.HTTPStatusError):
        clima.buscar_clima_atual(999, -46.9)


def test_buscar_clima_atual_timeout_propaga(monkeypatch):
    monkeypatch.setattr(
        httpx, "Client", lambda *a, **k: ClienteFalso(excecao=httpx.TimeoutException("expirou"))
    )

    with pytest.raises(httpx.TimeoutException):
        clima.buscar_clima_atual(-23.6, -46.9)
