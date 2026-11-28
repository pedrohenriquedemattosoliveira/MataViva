"""Backend que usa o CLI local do Claude Code (`claude -p`), sem chave de API.

Uso restrito a desenvolvimento/demo (seção 2 do plano). Ver docs/decisoes.md
para o porquê de cada flag — em especial por que `--add-dir` é obrigatório
(sem ele o Read de um arquivo fora do diretório de trabalho é negado em
silêncio) e por que não usamos `--json-schema` nem `--bare`.
"""
import json
import subprocess
from pathlib import Path

from app.config import settings
from app.services.ia.base import ErroBackendIA
from app.services.ia.parsing import interpretar_triagem, sanitizar_resumo
from app.services.ia.prompts import RESUMO_SYSTEM, TRIAGEM_SYSTEM, prompt_resumo_usuario, prompt_triagem_usuario
from app.services.ia.schemas import DadosResumo, TriagemResultado

# Fixo em haiku: ~4-15x mais barato que o padrão (sonnet) pra triagem/resumo,
# e o backend claude_code só é usado em desenvolvimento/demo (ver decisoes.md).
MODELO_CLI = "haiku"


def _montar_comando(prompt: str, system_prompt: str, tools: str, add_dir: str | None) -> list[str]:
    comando = [
        settings.claude_cli_path,
        "-p",
        prompt,
        "--output-format",
        "json",
        "--tools",
        tools,
        "--permission-prompts",
        "none",
        "--no-session-persistence",
        "--model",
        MODELO_CLI,
        "--exclude-dynamic-system-prompt-sections",
        "--system-prompt",
        system_prompt,
    ]
    if add_dir:
        comando += ["--add-dir", add_dir]
    return comando


def _rodar_cli(prompt: str, system_prompt: str, tools: str, add_dir: str | None) -> dict:
    comando = _montar_comando(prompt, system_prompt, tools, add_dir)

    try:
        resultado = subprocess.run(
            comando,
            capture_output=True,
            text=True,
            timeout=settings.ia_timeout_s,
            encoding="utf-8",
        )
    except subprocess.TimeoutExpired as exc:
        raise ErroBackendIA(f"claude CLI excedeu o timeout de {settings.ia_timeout_s}s") from exc
    except FileNotFoundError as exc:
        raise ErroBackendIA(f"claude CLI não encontrado em '{settings.claude_cli_path}'") from exc

    if resultado.returncode != 0:
        raise ErroBackendIA(f"claude CLI saiu com código {resultado.returncode}: {resultado.stderr[:500]}")

    try:
        envelope = json.loads(resultado.stdout)
    except json.JSONDecodeError as exc:
        raise ErroBackendIA("saída do claude CLI não é um envelope JSON válido") from exc

    if envelope.get("is_error"):
        raise ErroBackendIA(f"claude CLI reportou erro: {envelope.get('result')!r}")

    if envelope.get("permission_denials"):
        raise ErroBackendIA("claude CLI negou permissão de acesso a arquivo — resultado não confiável")

    return envelope


class BackendClaudeCode:
    def triagem(self, foto_path: str, texto: str) -> TriagemResultado:
        caminho_absoluto = str(Path(foto_path).resolve())
        pasta_upload = str(Path(caminho_absoluto).parent)
        prompt = prompt_triagem_usuario(texto, caminho_foto_para_ler=caminho_absoluto)

        ultima_falha: Exception | None = None
        for _tentativa in range(max(settings.ia_max_tentativas, 1)):
            try:
                envelope = _rodar_cli(prompt, TRIAGEM_SYSTEM, tools="Read", add_dir=pasta_upload)
            except ErroBackendIA as exc:
                ultima_falha = exc
                continue

            resultado = interpretar_triagem(envelope.get("result", ""), origem="claude_code")
            if resultado is not None:
                return resultado

            ultima_falha = ErroBackendIA("resposta do claude CLI não pôde ser interpretada como JSON válido")
            prompt = prompt + "\n\nIMPORTANTE: responda SOMENTE o JSON pedido, nenhum outro texto."

        raise ErroBackendIA(
            f"triagem via claude_code falhou após {settings.ia_max_tentativas} tentativa(s): {ultima_falha}"
        )

    def resumo(self, dados: DadosResumo) -> str:
        prompt = prompt_resumo_usuario(dados)

        ultima_falha: Exception | None = None
        for _tentativa in range(max(settings.ia_max_tentativas, 1)):
            try:
                envelope = _rodar_cli(prompt, RESUMO_SYSTEM, tools="", add_dir=None)
                return sanitizar_resumo(envelope.get("result", ""))
            except ErroBackendIA as exc:
                ultima_falha = exc

        raise ErroBackendIA(
            f"resumo via claude_code falhou após {settings.ia_max_tentativas} tentativa(s): {ultima_falha}"
        )
