"""Interface que todo backend de IA precisa implementar (seção 3.2 do plano)."""
from typing import Protocol

from app.services.ia.schemas import DadosResumo, TriagemResultado


class BackendIA(Protocol):
    def triagem(self, foto_path: str, texto: str) -> TriagemResultado: ...

    def resumo(self, dados: DadosResumo) -> str: ...


class ErroBackendIA(Exception):
    """Levantada por um backend quando não conseguiu produzir um resultado confiável.

    A fachada captura isto (e qualquer outra exceção) e segue para o próximo
    backend/fallback — nunca deixa subir para o endpoint.
    """
