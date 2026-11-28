"""Score de prioridade por regra TRANSPARENTE (não é o LLM que decide).

O score é a soma de pesos explicáveis. O Claude só é usado depois para
traduzir esses números num resumo em linguagem natural (veja app/services/ia/).

Faixas (0-100):
- n_denuncias:            até 25 pontos (mais relatos independentes = mais grave)
- foco_satelite_proximo:  até 25 pontos (há foco de calor FIRMS a <1km e <6h)
- vento:                  até 20 pontos (vento forte espalha o fogo mais rápido)
- umidade:                até 15 pontos (umidade baixa = vegetação mais seca)
- proximidade_sensivel:   até 15 pontos (perto de casas/escolas/mananciais)
"""
from dataclasses import dataclass


@dataclass
class EntradaScore:
    n_denuncias: int
    tem_foco_satelite_proximo: bool
    velocidade_vento_kmh: float
    umidade_relativa_pct: float
    distancia_area_sensivel_m: float | None


def _score_n_denuncias(n: int) -> float:
    return min(n, 5) * 5  # 1 denúncia = 5 pts, 5+ denúncias = 25 pts (máximo)


def _score_foco_satelite(tem_foco: bool) -> float:
    return 25.0 if tem_foco else 0.0


def _score_vento(velocidade_kmh: float) -> float:
    if velocidade_kmh >= 40:
        return 20.0
    if velocidade_kmh >= 25:
        return 14.0
    if velocidade_kmh >= 10:
        return 7.0
    return 0.0


def _score_umidade(umidade_pct: float) -> float:
    if umidade_pct <= 20:
        return 15.0
    if umidade_pct <= 35:
        return 10.0
    if umidade_pct <= 50:
        return 5.0
    return 0.0


def _score_proximidade_sensivel(distancia_m: float | None) -> float:
    if distancia_m is None:
        return 0.0
    if distancia_m <= 200:
        return 15.0
    if distancia_m <= 500:
        return 10.0
    if distancia_m <= 1000:
        return 5.0
    return 0.0


def calcular_score(entrada: EntradaScore) -> dict:
    partes = {
        "n_denuncias": _score_n_denuncias(entrada.n_denuncias),
        "foco_satelite_proximo": _score_foco_satelite(entrada.tem_foco_satelite_proximo),
        "vento": _score_vento(entrada.velocidade_vento_kmh),
        "umidade": _score_umidade(entrada.umidade_relativa_pct),
        "proximidade_sensivel": _score_proximidade_sensivel(entrada.distancia_area_sensivel_m),
    }
    partes["total"] = round(sum(partes.values()), 2)
    return partes
