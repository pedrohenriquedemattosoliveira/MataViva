import json
import subprocess

import pytest

from app.services.ia import backend_claude_code as modulo
from app.services.ia.backend_claude_code import BackendClaudeCode
from app.services.ia.base import ErroBackendIA
from app.services.ia.schemas import DadosResumo

ENVELOPE_TRIAGEM_OK = json.dumps(
    {
        "is_error": False,
        "permission_denials": [],
        "result": '{"e_incendio": true, "tipo": "fogo_ativo", "confianca": 0.9, "justificativa": "fumaça densa"}',
    }
)

ENVELOPE_RESUMO_OK = json.dumps(
    {
        "is_error": False,
        "permission_denials": [],
        "result": "3 denúncias, score 72, vento forte.",
    }
)


def _processo_falso(stdout: str, returncode: int = 0, stderr: str = ""):
    return subprocess.CompletedProcess(args=[], returncode=returncode, stdout=stdout, stderr=stderr)


@pytest.fixture(autouse=True)
def tentativas_rapidas(monkeypatch):
    monkeypatch.setattr(modulo.settings, "ia_max_tentativas", 2)
    monkeypatch.setattr(modulo.settings, "ia_timeout_s", 5)


def test_triagem_sucesso(monkeypatch, tmp_path):
    foto = tmp_path / "foto.jpg"
    foto.write_bytes(b"fake")

    monkeypatch.setattr(subprocess, "run", lambda *a, **k: _processo_falso(ENVELOPE_TRIAGEM_OK))

    resultado = BackendClaudeCode().triagem(str(foto), "fumaça perto da estrada")
    assert resultado.e_incendio is True
    assert resultado.tipo == "fogo_ativo"
    assert resultado.origem == "claude_code"


def test_triagem_passa_add_dir_da_pasta_da_foto(monkeypatch, tmp_path):
    foto = tmp_path / "foto.jpg"
    foto.write_bytes(b"fake")

    comandos_capturados = []

    def run_falso(comando, **kwargs):
        comandos_capturados.append(comando)
        return _processo_falso(ENVELOPE_TRIAGEM_OK)

    monkeypatch.setattr(subprocess, "run", run_falso)
    BackendClaudeCode().triagem(str(foto), "texto")

    comando = comandos_capturados[0]
    assert "--add-dir" in comando
    assert str(tmp_path) in comando[comando.index("--add-dir") + 1]


def test_triagem_timeout_levanta_erro_apos_retentativas(monkeypatch, tmp_path):
    foto = tmp_path / "foto.jpg"
    foto.write_bytes(b"fake")

    def run_timeout(comando, **kwargs):
        raise subprocess.TimeoutExpired(cmd=comando, timeout=5)

    monkeypatch.setattr(subprocess, "run", run_timeout)

    with pytest.raises(ErroBackendIA):
        BackendClaudeCode().triagem(str(foto), "texto")


def test_triagem_exit_code_diferente_de_zero(monkeypatch, tmp_path):
    foto = tmp_path / "foto.jpg"
    foto.write_bytes(b"fake")

    monkeypatch.setattr(subprocess, "run", lambda *a, **k: _processo_falso("", returncode=1, stderr="boom"))

    with pytest.raises(ErroBackendIA):
        BackendClaudeCode().triagem(str(foto), "texto")


def test_triagem_permission_denial_levanta_erro(monkeypatch, tmp_path):
    foto = tmp_path / "foto.jpg"
    foto.write_bytes(b"fake")

    envelope = json.dumps({"is_error": False, "permission_denials": [{"tool_name": "Read"}], "result": "{}"})
    monkeypatch.setattr(subprocess, "run", lambda *a, **k: _processo_falso(envelope))

    with pytest.raises(ErroBackendIA):
        BackendClaudeCode().triagem(str(foto), "texto")


def test_triagem_json_corrompido_retenta_e_depois_falha(monkeypatch, tmp_path):
    foto = tmp_path / "foto.jpg"
    foto.write_bytes(b"fake")

    envelope_lixo = json.dumps({"is_error": False, "permission_denials": [], "result": "isso não é JSON"})
    chamadas = []

    def run_falso(comando, **kwargs):
        chamadas.append(comando)
        return _processo_falso(envelope_lixo)

    monkeypatch.setattr(subprocess, "run", run_falso)

    with pytest.raises(ErroBackendIA):
        BackendClaudeCode().triagem(str(foto), "texto")
    assert len(chamadas) == 2  # respeitou ia_max_tentativas = 2


def test_resumo_sucesso(monkeypatch):
    monkeypatch.setattr(subprocess, "run", lambda *a, **k: _processo_falso(ENVELOPE_RESUMO_OK))

    dados = DadosResumo(n_denuncias=3, minutos_desde_primeira=10, score=72.0, prioridade="alta")
    resumo = BackendClaudeCode().resumo(dados)
    assert "3 denúncias" in resumo


def test_resumo_sem_add_dir_e_sem_tools(monkeypatch):
    comandos_capturados = []

    def run_falso(comando, **kwargs):
        comandos_capturados.append(comando)
        return _processo_falso(ENVELOPE_RESUMO_OK)

    monkeypatch.setattr(subprocess, "run", run_falso)
    dados = DadosResumo(n_denuncias=1, minutos_desde_primeira=5, score=10.0, prioridade="baixa")
    BackendClaudeCode().resumo(dados)

    comando = comandos_capturados[0]
    assert "--add-dir" not in comando
    assert comando[comando.index("--tools") + 1] == ""
