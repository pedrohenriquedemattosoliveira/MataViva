"""Contratos fixos da camada de IA (seção 3.1 do plano).

Estes schemas são o contrato entre a fachada (``ia/__init__.py``) e qualquer
backend (``claude_code``, ``api``, cache, fallback). Nenhum backend pode
devolver um formato diferente deste.
"""
import json

from pydantic import BaseModel, Field, field_validator

TIPOS_VALIDOS = ("fogo_ativo", "fumaca", "queima_controlada", "nao_e_incendio", "indeterminado")
ORIGENS_VALIDAS = ("claude_code", "api", "cache", "fallback")
PRIORIDADES_VALIDAS = ("baixa", "media", "alta")


class TriagemResultado(BaseModel):
    e_incendio: bool | None
    tipo: str = "indeterminado"
    confianca: float = Field(ge=0.0, le=1.0)
    justificativa: str
    origem: str = "fallback"

    @field_validator("tipo")
    @classmethod
    def _valida_tipo(cls, valor: str) -> str:
        return valor if valor in TIPOS_VALIDOS else "indeterminado"

    @field_validator("origem")
    @classmethod
    def _valida_origem(cls, valor: str) -> str:
        return valor if valor in ORIGENS_VALIDAS else "fallback"


class DadosResumo(BaseModel):
    n_denuncias: int
    minutos_desde_primeira: int
    foco_satelite_distancia_m: float | None = None
    vento_kmh: float | None = None
    umidade_pct: float | None = None
    proximidade: list[str] = Field(default_factory=list)
    score: float
    prioridade: str = "baixa"

    @field_validator("prioridade")
    @classmethod
    def _valida_prioridade(cls, valor: str) -> str:
        return valor if valor in PRIORIDADES_VALIDAS else "baixa"

    def chave_canonica(self) -> str:
        """JSON com chaves ordenadas, usado para calcular a chave de cache."""
        return json.dumps(self.model_dump(mode="json"), sort_keys=True, ensure_ascii=True)


def resultado_indeterminado(origem: str = "fallback", justificativa: str = "Falha na triagem por IA.") -> TriagemResultado:
    return TriagemResultado(e_incendio=None, tipo="indeterminado", confianca=0.0, justificativa=justificativa, origem=origem)
