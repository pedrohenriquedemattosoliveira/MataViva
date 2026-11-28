"""Parsing defensivo da saída da IA (seção 3.6 do plano).

Nenhum backend garante JSON puro: pode vir com texto antes/depois, cercas
```json, ou campos fora do domínio esperado. Este módulo nunca levanta
exceção para "formato ruim" — quem chama decide o que fazer com `None`.
"""
import json
import re

from pydantic import ValidationError

from app.services.ia.schemas import TriagemResultado

_CERCA_JSON = re.compile(r"```(?:json)?", re.IGNORECASE)


def extrair_json(texto: str) -> dict | None:
    """Extrai o maior trecho entre a primeira '{' e a última '}' e faz parse.

    Retorna None se não achar chaves, ou se o trecho não for JSON válido.
    """
    if not texto:
        return None

    sem_cercas = _CERCA_JSON.sub("", texto)

    inicio = sem_cercas.find("{")
    fim = sem_cercas.rfind("}")
    if inicio == -1 or fim == -1 or fim < inicio:
        return None

    trecho = sem_cercas[inicio : fim + 1]
    try:
        dados = json.loads(trecho)
    except json.JSONDecodeError:
        return None

    return dados if isinstance(dados, dict) else None


def interpretar_triagem(texto: str, origem: str) -> TriagemResultado | None:
    """Tenta interpretar a saída bruta do backend como TriagemResultado.

    Retorna None quando o JSON é inválido ou não casa com o schema — quem
    chama decide se tenta de novo ou cai no fallback. Valores fora do
    domínio (tipo desconhecido, confiança fora de 0-1) são normalizados
    pelos validators do schema, nunca aceitos "do jeito que vieram".
    """
    dados = extrair_json(texto)
    if dados is None:
        return None

    dados = dict(dados)
    dados["origem"] = origem

    try:
        return TriagemResultado(**dados)
    except ValidationError:
        return None


def sanitizar_resumo(texto: str, limite_caracteres: int = 280) -> str:
    """Remove formatação markdown comum e aplica o limite rígido de caracteres.

    Nunca confia no modelo para respeitar o limite ou evitar markdown —
    isso é imposto aqui, sempre.
    """
    if not texto:
        return ""

    linhas_limpas = []
    for linha in texto.splitlines():
        linha_sem_markdown = linha.strip()
        if not linha_sem_markdown:
            continue
        if linha_sem_markdown.startswith("#"):
            continue
        if linha_sem_markdown.startswith("**") and linha_sem_markdown.endswith("**") and "caractere" in linha_sem_markdown.lower():
            continue
        linha_sem_markdown = re.sub(r"\*\*(.*?)\*\*", r"\1", linha_sem_markdown)
        linha_sem_markdown = re.sub(r"[*_`]", "", linha_sem_markdown)
        linhas_limpas.append(linha_sem_markdown)

    resultado = " ".join(linhas_limpas).strip()
    return resultado[:limite_caracteres]
