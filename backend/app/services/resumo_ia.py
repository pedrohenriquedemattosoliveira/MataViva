"""Gera o card de resumo de um incidente em linguagem natural.

O Claude aqui só EXPLICA um score já calculado por regra transparente
(veja score_prioridade.py) — ele não decide a prioridade.
"""
from anthropic import Anthropic

from app.config import settings

_cliente: Anthropic | None = None


def _get_cliente() -> Anthropic:
    global _cliente
    if _cliente is None:
        _cliente = Anthropic(api_key=settings.anthropic_api_key)
    return _cliente


PROMPT_SISTEMA = """Você escreve resumos curtos e objetivos para operadores da Defesa Civil
de Cotia que estão vendo um dashboard de ocorrências. Use no máximo 3 frases, tom
factual e direto, sem alarmismo e sem inventar informação que não foi fornecida.
"""


def gerar_resumo(
    n_denuncias: int,
    score: float,
    score_detalhe: dict,
    tipo_predominante: str,
    tem_foco_satelite: bool,
    vento_kmh: float,
    umidade_pct: float,
) -> str:
    contexto = (
        f"Incidente com {n_denuncias} denúncia(s), tipo predominante: {tipo_predominante}. "
        f"Score de prioridade: {score}/100 (detalhe: {score_detalhe}). "
        f"Foco de calor de satélite próximo: {'sim' if tem_foco_satelite else 'não'}. "
        f"Vento: {vento_kmh} km/h. Umidade relativa: {umidade_pct}%."
    )

    resposta = _get_cliente().messages.create(
        model=settings.anthropic_model,
        max_tokens=200,
        system=PROMPT_SISTEMA,
        messages=[{"role": "user", "content": contexto}],
    )
    return resposta.content[0].text.strip()
