"""Fachada única para toda chamada de IA do projeto (seção 3.3 do plano).

Ordem: cache -> backend configurado (IA_BACKEND) -> fallback "indeterminado".
Nenhuma falha de IA chega ao chamador como exceção — o pior caso é sempre
um TriagemResultado/resumo de fallback. Routers, agrupamento e score não
sabem (e não precisam saber) qual backend está por trás.
"""
import logging

from app.config import settings
from app.services.ia import cache
from app.services.ia.base import ErroBackendIA
from app.services.ia.schemas import DadosResumo, TriagemResultado, resultado_indeterminado

logger = logging.getLogger(__name__)

RESUMO_FALLBACK = "Resumo indisponível no momento. Verifique os dados do incidente manualmente."


def _obter_backend():
    if settings.ia_backend == "api":
        from app.services.ia.backend_api import BackendAPI

        return BackendAPI()

    from app.services.ia.backend_claude_code import BackendClaudeCode

    return BackendClaudeCode()


def _ler_foto_bytes(foto_path: str) -> bytes:
    with open(foto_path, "rb") as arquivo:
        return arquivo.read()


def analisar_foto(foto_path: str, texto: str | None) -> TriagemResultado:
    """Triagem de uma denúncia. Nunca levanta exceção."""
    texto = texto or ""

    try:
        foto_bytes = _ler_foto_bytes(foto_path)
    except OSError:
        logger.warning("Não foi possível ler a foto em '%s' para calcular a chave de cache.", foto_path, exc_info=True)
        return resultado_indeterminado(justificativa="Não foi possível ler o arquivo da foto.")

    chave = cache.chave_triagem(foto_bytes, texto)

    dados_cache = cache.ler(chave)
    if dados_cache is not None:
        try:
            resultado_cache = TriagemResultado(**dados_cache)
            resultado_cache.origem = "cache"
            return resultado_cache
        except Exception:
            logger.warning("Cache de triagem corrompido para a chave %s; ignorando.", chave, exc_info=True)

    if settings.ia_modo == "cache_only":
        return resultado_indeterminado(justificativa="Sem cache disponível (IA_MODO=cache_only).")

    try:
        backend = _obter_backend()
        resultado = backend.triagem(foto_path, texto)
    except ErroBackendIA:
        logger.warning("Backend de IA (%s) falhou na triagem; usando fallback.", settings.ia_backend, exc_info=True)
        return resultado_indeterminado()
    except Exception:
        logger.warning("Erro inesperado no backend de IA (%s) na triagem; usando fallback.", settings.ia_backend, exc_info=True)
        return resultado_indeterminado()

    cache.escrever(chave, resultado.model_dump())
    return resultado


def gerar_resumo(dados: DadosResumo) -> str:
    """Resumo em linguagem natural de um incidente. Nunca levanta exceção."""
    chave = cache.chave_resumo(dados.chave_canonica())

    resumo_cache = cache.ler(chave)
    if resumo_cache is not None and "texto" in resumo_cache:
        return resumo_cache["texto"]

    if settings.ia_modo == "cache_only":
        return RESUMO_FALLBACK

    try:
        backend = _obter_backend()
        texto_resumo = backend.resumo(dados)
    except ErroBackendIA:
        logger.warning("Backend de IA (%s) falhou no resumo; usando fallback.", settings.ia_backend, exc_info=True)
        return RESUMO_FALLBACK
    except Exception:
        logger.warning("Erro inesperado no backend de IA (%s) no resumo; usando fallback.", settings.ia_backend, exc_info=True)
        return RESUMO_FALLBACK

    if not texto_resumo:
        return RESUMO_FALLBACK

    cache.escrever(chave, {"texto": texto_resumo})
    return texto_resumo
