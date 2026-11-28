"""Backend que usa a API da Anthropic via SDK `anthropic` (caminho futuro/fallback).

Precisa de ANTHROPIC_API_KEY no .env. Usa os mesmos prompts e o mesmo
parsing defensivo do backend claude_code — o contrato de saída é idêntico.
"""
import base64
import mimetypes

from anthropic import Anthropic

from app.config import settings
from app.services.ia.base import ErroBackendIA
from app.services.ia.parsing import interpretar_triagem, sanitizar_resumo
from app.services.ia.prompts import RESUMO_SYSTEM, TRIAGEM_SYSTEM, prompt_resumo_usuario, prompt_triagem_usuario
from app.services.ia.schemas import DadosResumo, TriagemResultado

_cliente: Anthropic | None = None


def _get_cliente() -> Anthropic:
    global _cliente
    if _cliente is None:
        _cliente = Anthropic(api_key=settings.anthropic_api_key)
    return _cliente


def _media_type_da_foto(foto_path: str) -> str:
    tipo, _ = mimetypes.guess_type(foto_path)
    return tipo if tipo in ("image/jpeg", "image/png", "image/webp") else "image/jpeg"


class BackendAPI:
    def triagem(self, foto_path: str, texto: str) -> TriagemResultado:
        try:
            with open(foto_path, "rb") as arquivo:
                foto_base64 = base64.standard_b64encode(arquivo.read()).decode("utf-8")
        except OSError as exc:
            raise ErroBackendIA(f"não foi possível ler a foto em '{foto_path}': {exc}") from exc

        media_type = _media_type_da_foto(foto_path)
        prompt_usuario = prompt_triagem_usuario(texto, caminho_foto_para_ler=None)

        ultima_falha: Exception | None = None
        for _tentativa in range(max(settings.ia_max_tentativas, 1)):
            try:
                resposta = _get_cliente().messages.create(
                    model=settings.anthropic_model,
                    max_tokens=300,
                    system=TRIAGEM_SYSTEM,
                    messages=[
                        {
                            "role": "user",
                            "content": [
                                {
                                    "type": "image",
                                    "source": {"type": "base64", "media_type": media_type, "data": foto_base64},
                                },
                                {"type": "text", "text": prompt_usuario},
                            ],
                        }
                    ],
                )
            except Exception as exc:  # erro de rede, rate limit, chave inválida, etc.
                ultima_falha = exc
                continue

            texto_resposta = resposta.content[0].text if resposta.content else ""
            resultado = interpretar_triagem(texto_resposta, origem="api")
            if resultado is not None:
                return resultado
            ultima_falha = ErroBackendIA("resposta da API não pôde ser interpretada como JSON válido")

        raise ErroBackendIA(f"triagem via api falhou após {settings.ia_max_tentativas} tentativa(s): {ultima_falha}")

    def resumo(self, dados: DadosResumo) -> str:
        prompt_usuario = prompt_resumo_usuario(dados)

        ultima_falha: Exception | None = None
        for _tentativa in range(max(settings.ia_max_tentativas, 1)):
            try:
                resposta = _get_cliente().messages.create(
                    model=settings.anthropic_model,
                    max_tokens=200,
                    system=RESUMO_SYSTEM,
                    messages=[{"role": "user", "content": prompt_usuario}],
                )
                texto_resposta = resposta.content[0].text if resposta.content else ""
                return sanitizar_resumo(texto_resposta)
            except Exception as exc:
                ultima_falha = exc

        raise ErroBackendIA(f"resumo via api falhou após {settings.ia_max_tentativas} tentativa(s): {ultima_falha}")
