"""Triagem por IA (visão) de uma denúncia: recebe foto + texto e devolve um
JSON {e_incendio, tipo, confianca, justificativa}.

IMPORTANTE: isto é uma triagem com confiança, não um veredito. O resultado
apoia a priorização; a decisão final é sempre humana (Defesa Civil / 193).
"""
import base64
import json

from anthropic import Anthropic

from app.config import settings
from app.schemas.denuncia import TriagemIA

_cliente: Anthropic | None = None


def _get_cliente() -> Anthropic:
    global _cliente
    if _cliente is None:
        _cliente = Anthropic(api_key=settings.anthropic_api_key)
    return _cliente


PROMPT_SISTEMA = """Você é um assistente de triagem para a Defesa Civil de Cotia (SP).
Analise a foto e a descrição de uma possível denúncia de incêndio em vegetação.

Distinga fogo real de: fumaça de outra origem, pôr do sol, neblina, churrasqueira,
queima controlada autorizada. Seja conservador: se houver dúvida razoável, reduza a
confiança em vez de afirmar com certeza.

Responda APENAS com um JSON no formato exato:
{"e_incendio": true|false, "tipo": "vegetacao|lixo|estrutura|outro|indeterminado", \
"confianca": 0.0 a 1.0, "justificativa": "uma frase objetiva"}
"""


def triar_denuncia(foto_bytes: bytes, media_type: str, descricao: str | None) -> TriagemIA:
    foto_base64 = base64.standard_b64encode(foto_bytes).decode("utf-8")
    texto_usuario = descricao or "(sem descrição do morador)"

    resposta = _get_cliente().messages.create(
        model=settings.anthropic_model,
        max_tokens=300,
        system=PROMPT_SISTEMA,
        messages=[
            {
                "role": "user",
                "content": [
                    {
                        "type": "image",
                        "source": {"type": "base64", "media_type": media_type, "data": foto_base64},
                    },
                    {"type": "text", "text": f"Descrição do morador: {texto_usuario}"},
                ],
            }
        ],
    )

    texto_resposta = resposta.content[0].text.strip()
    dados = json.loads(texto_resposta)
    return TriagemIA(**dados)
