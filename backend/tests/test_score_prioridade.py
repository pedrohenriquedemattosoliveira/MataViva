from app.services.score_prioridade import EntradaScore, calcular_score


def test_score_maximo():
    entrada = EntradaScore(
        n_denuncias=10,
        tem_foco_satelite_proximo=True,
        velocidade_vento_kmh=50,
        umidade_relativa_pct=10,
        distancia_area_sensivel_m=100,
    )
    resultado = calcular_score(entrada)
    assert resultado["total"] == 100.0


def test_score_minimo():
    entrada = EntradaScore(
        n_denuncias=0,
        tem_foco_satelite_proximo=False,
        velocidade_vento_kmh=0,
        umidade_relativa_pct=80,
        distancia_area_sensivel_m=None,
    )
    resultado = calcular_score(entrada)
    assert resultado["total"] == 0.0


def test_score_uma_denuncia():
    entrada = EntradaScore(
        n_denuncias=1,
        tem_foco_satelite_proximo=False,
        velocidade_vento_kmh=0,
        umidade_relativa_pct=80,
        distancia_area_sensivel_m=None,
    )
    resultado = calcular_score(entrada)
    assert resultado["n_denuncias"] == 5.0
    assert resultado["total"] == 5.0
