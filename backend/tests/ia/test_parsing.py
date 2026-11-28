from app.services.ia.parsing import extrair_json, interpretar_triagem, sanitizar_resumo

JSON_VALIDO = '{"e_incendio": true, "tipo": "fogo_ativo", "confianca": 0.9, "justificativa": "fumaça densa"}'


def test_json_limpo():
    assert extrair_json(JSON_VALIDO) == {
        "e_incendio": True,
        "tipo": "fogo_ativo",
        "confianca": 0.9,
        "justificativa": "fumaça densa",
    }


def test_json_com_texto_antes_e_depois():
    texto = f"Aqui está minha análise:\n{JSON_VALIDO}\nEspero que ajude!"
    assert extrair_json(texto) is not None


def test_json_com_cerca_markdown():
    texto = f"```json\n{JSON_VALIDO}\n```"
    assert extrair_json(texto) is not None


def test_json_invalido_retorna_none():
    assert extrair_json("isso não é JSON nenhum") is None
    assert extrair_json("") is None
    assert extrair_json("{ json quebrado sem fechar") is None


def test_interpretar_triagem_valida():
    resultado = interpretar_triagem(JSON_VALIDO, origem="claude_code")
    assert resultado is not None
    assert resultado.tipo == "fogo_ativo"
    assert resultado.origem == "claude_code"
    assert resultado.confianca == 0.9


def test_interpretar_triagem_tipo_desconhecido_vira_indeterminado():
    texto = '{"e_incendio": null, "tipo": "lava_vulcanica", "confianca": 0.5, "justificativa": "x"}'
    resultado = interpretar_triagem(texto, origem="api")
    assert resultado is not None
    assert resultado.tipo == "indeterminado"


def test_interpretar_triagem_confianca_fora_da_faixa_e_rejeitada():
    texto = '{"e_incendio": true, "tipo": "fogo_ativo", "confianca": 1.5, "justificativa": "x"}'
    assert interpretar_triagem(texto, origem="api") is None


def test_interpretar_triagem_campo_faltando_e_rejeitada():
    texto = '{"e_incendio": true, "tipo": "fogo_ativo"}'
    assert interpretar_triagem(texto, origem="api") is None


def test_interpretar_triagem_json_invalido_retorna_none():
    assert interpretar_triagem("não é json", origem="api") is None


def test_sanitizar_resumo_remove_markdown_e_trunca():
    texto = "# Resumo\n\n**3 denúncias**, score 72.\n\n**Caracteres: 92/280**"
    resultado = sanitizar_resumo(texto, limite_caracteres=280)
    assert "#" not in resultado
    assert "**" not in resultado
    assert "Caracteres" not in resultado
    assert "3 denúncias" in resultado


def test_sanitizar_resumo_respeita_limite_rigido():
    texto = "a" * 500
    assert len(sanitizar_resumo(texto, limite_caracteres=280)) == 280


def test_sanitizar_resumo_texto_vazio():
    assert sanitizar_resumo("") == ""
    assert sanitizar_resumo(None) == ""
