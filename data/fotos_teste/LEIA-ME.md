# Fotos de teste

## Fotos reais (Wikimedia Commons, [F3])

Baixadas para testar e calibrar o prompt de triagem (`backend/app/services/ia/prompts.py`)
com cenas reais, não só cor sólida. Atribuição por imagem:

| Arquivo | Fonte | Autor | Licença |
|---|---|---|---|
| `fogo_real_vegetacao.jpg` | [Commons](https://commons.wikimedia.org/wiki/File:Summer_fire_low_field_vegetation_in_flames.jpg) | U.S. Fish and Wildlife Service | Domínio público |
| `fumaca_incendio_floresta.jpg` | [Commons](https://commons.wikimedia.org/wiki/File:Black_forest_fire_smoke_rising_to_sky.jpg) | Murphy Karen, U.S. Fish and Wildlife Service | Domínio público |
| `por_do_sol_laranja.jpg` | [Commons](https://commons.wikimedia.org/wiki/File:A_beautiful_sunset_over_a_lush_green_forest.%E2%98%98%EF%B8%8F.jpg) | ver página da imagem | CC BY-SA 4.0 |
| `neblina_floresta.jpg` | [Commons](https://commons.wikimedia.org/wiki/File:Foggy_forest_-_Rinderschinken,_St._Jakob_in_Defereggen,_Tyrol.jpg) | Ted Moravec | CC0 |
| `churrasqueira.jpg` | [Commons](https://commons.wikimedia.org/wiki/File:A_greasy_barbecue_grill_with_the_glow_of_coals_behind.jpg) | domdomegg | CC BY 4.0 |
| `vegetacao_normal_controle.jpg` | [Commons](https://commons.wikimedia.org/wiki/File:Atlantic_Forest_trees_in_the_Jardim_Bot%C3%A2nico_de_S%C3%A3o_Paulo.jpg) | Wilfredor | CC0 |

Essas 6 cobrem os casos que o prompt precisa distinguir: fogo real,
fumaça (sem fogo visível), pôr do sol (falso positivo clássico), neblina
(outro falso positivo clássico), churrasqueira/queima controlada, e um
controle negativo (vegetação normal, Mata Atlântica — mesmo bioma de
Cotia, sem nada de anormal).

## Fotos sintéticas (cor sólida, do scaffold original)

`fogo_simulado.jpg`, `ceu_azul.jpg`, `noite_escura.jpg` — cor sólida
gerada por script, sem textura real. Mantidas como casos de "imagem de
baixa qualidade/ambígua" (testam se a IA assume confiança baixa quando
não há informação visual suficiente), mas **não substituem** fotos reais
pra calibrar a distinção fogo-real vs falso-positivo.

## Resultados da calibração [F3]

Ver `docs/decisoes.md` — seção `[F3]` para os resultados de cada rodada
de teste e o que foi ajustado no prompt.
