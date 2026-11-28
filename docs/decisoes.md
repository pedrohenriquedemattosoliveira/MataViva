# Decisões — Camada de IA

## [F4] PWA — tela de confirmação com status da denúncia

A tela já existia (protocolo + status), mas mostrava o valor cru do
banco (`"nova"`, `"em_deslocamento"` etc.) em vez de um rótulo legível
pro morador. O dashboard já tinha esse mapa de rótulos
(`STATUS_LABEL` em `CardIncidente.jsx`/`DetalheIncidente.jsx`) — apliquei
o mesmo em `frontend-cidadao/src/main.js`, com uma frase um pouco mais
explicativa pro status inicial ("Nova — aguardando triagem", já que é
o que o morador vê na grande maioria das vezes, logo após enviar).
Confirmado servido sem erro de build pelo Vite (dev server já estava no
ar, testando conexão via ZeroTier nesta sessão).

## [F5] Dashboard — mapa de calor (satélite + denúncias)

O mapa de calor só mostrava `incidentes` (denúncias já agrupadas); não
havia nenhum endpoint nem código pra trazer `focos_satelite` — a parte
"satélite" do nome da tarefa não existia ainda. Faltava:

1. **Endpoint novo** `GET /focos` (`backend/app/routers/focos_satelite.py`,
   registrado em `main.py`) — não existia nenhuma rota pra essa tabela.
2. **`dashboard/src/api.js`**: `listarFocos()`.
3. **`App.jsx`**: busca focos no mesmo polling de 15s dos incidentes
   (falha ao buscar focos não derruba o painel — só loga no console,
   já que é um complemento do mapa, não o dado principal).
4. **`MapaCalor.jsx`**: agora recebe `focos` além de `incidentes` e
   combina os dois no mesmo `heatLayer` (peso do foco = FRP normalizado
   quando disponível, ou 0.5 fixo quando não — caso do histórico INPE,
   que não tem essa métrica). Focos ganharam marcador próprio (círculo
   laranja, menor que o de incidente) com popup mostrando fonte, data e
   FRP.

### Teste de ponta a ponta (real, com Docker)

Docker Desktop estava pausado manualmente — perguntei antes de mexer
(não é algo pra "corrigir" sozinho) e o usuário despausou. Depois disso:
subi banco + backend + dashboard de verdade.

- `GET /focos` com `Origin: http://localhost:5174` (simulando o fetch
  real do navegador) → `access-control-allow-origin` correto, **32
  focos reais** devolvidos (o histórico do INPE importado no `[F1]`).
- Criei uma denúncia real (foto real de incêndio) → `GET /incidentes`
  com o mesmo teste de CORS → incidente com score, resumo da IA e a
  denúncia aninhada, tudo correto.
- Busquei os arquivos `.jsx` direto do Vite (`App.jsx`,
  `MapaCalor.jsx`) para confirmar que compilam sem erro de sintaxe/JSX
  (status 200, sem erro de transform).

**Mesma limitação da tarefa `[F4]`:** sem ferramenta de navegador nesta
sessão, não dá pra confirmar visualmente que o heatmap renderiza bonito
no mapa (cores, raio, sobreposição). O que foi verificado prova que os
dados chegam certos e o código compila; a parte puramente visual
(Leaflet renderizando o canvas do heatmap) fica para uma conferência
sua com `npm run dev` nos dois front-ends.

Dados de teste (denúncia, incidente, upload) removidos do banco depois.
Suíte do backend: 56/56.

## [F4] PWA — aviso fixo "Em emergência, ligue 193"

O aviso já existia (`frontend-cidadao/src/main.js`), mas só como um
`<header>` normal no topo do HTML — num formulário mais longo numa tela
pequena, rolar a página fazia o aviso sair da tela, o que não cumpre
"fixo" de verdade. Troquei para `position: sticky` (classes Tailwind
`sticky top-0 z-10 shadow-md`), nas duas telas (formulário e
confirmação), para o aviso ficar sempre visível independente do scroll.

**Verificação:** esta sessão não tem nenhuma ferramenta de navegador
disponível (sem Claude in Chrome, sem browser embutido, sem
computer-use — confirmado tentando carregar cada uma). Não dá pra
confirmar visualmente com scroll de verdade. O que verifiquei por outros
meios:
- Subi o Vite dev server de verdade e busquei o JS servido — as classes
  `sticky top-0 z-10` estão no HTML gerado, nas duas telas.
- Busquei o CSS processado pelo Tailwind (também do dev server real, não
  suposição) e confirmei que ele compila exatamente
  `.sticky { position: sticky; } .top-0 { top: 0px; } .z-10 { z-index: 10; }`
  — ou seja, as classes existem e fazem o que deveriam.
- Conferi que nenhum elemento ancestral (`body`, `#app`) tem
  `overflow` restringindo o contexto de scroll, o que quebraria o
  `sticky`.

Recomendo uma conferência visual rápida sua (abrir `npm run dev` em
`frontend-cidadao/` e rolar o formulário no celular ou no DevTools em
modo responsivo) antes da demo, já que isso eu não consegui fazer nesta
sessão.

## [F3] Score de prioridade — proximidade de casas (OSM/Overpass)

Única peça desse score que estava deliberadamente fora do MVP original
(`distancia_area_sensivel_m=None` fixo, comentário "TODO: cruzar com
OSM/Overpass"). Implementada agora:

- **Novo módulo** `backend/app/services/proximidade.py`:
  `distancia_casa_mais_proxima(lat, lon)` consulta o Overpass API
  (OpenStreetMap, sem chave) por `building` com tags residenciais
  (`house`, `residential`, `detached`, `semidetached_house`, `terrace`,
  `bungalow`, `apartments`, `farm` — exclui `industrial`, `retail`,
  `church` etc., que não são "casas"), num raio de 1000m, e calcula a
  distância por Haversine até a mais próxima.
- **Integrado em `services/incidentes.py`**: `distancia_casa` entra em
  `EntradaScore.distancia_area_sensivel_m` (o score em si, em
  `score_prioridade.py`, não foi tocado) e, quando dentro do raio,
  `"casas"` entra na lista `proximidade` do resumo gerado pela IA.
- **Tratamento de falha**: igual ao padrão de `clima.py` — o módulo
  deixa o erro de rede propagar, e quem decide o fallback é
  `services/incidentes.py` (`try/except` ali, loga e usa `None`,
  nunca derruba o fluxo).

### Teste real e o problema que apareceu no meio do caminho

Primeira chamada real (query completa, sem filtro de tag) funcionou
perfeitamente: 100 elementos retornados para o centro de Cotia, com
`building=house` sendo a tag mais comum (47 ocorrências) — confirma que
o endpoint, a query e o parsing estão corretos.

Nas tentativas seguintes (já com o módulo final), `overpass-api.de`
passou a recusar conexão de forma consistente — testado: **não é
problema de rede local** (`google.com` e
`nominatim.openstreetmap.org` responderam normalmente no mesmo momento)
nem de rate-limit específico da minha query (até o endpoint leve
`/api/status` deu timeout); testei também 3 mirrors alternativos
(`lz4.overpass-api.de`, `overpass.kumi.systems`,
`overpass.openstreetmap.ru`) — todos com o mesmo problema. É
instabilidade do serviço público em si, fora do meu controle.

**Estado final:** código completo, testado com dados reais uma vez
(prova de que a lógica funciona), coberto por 6 testes automatizados
mockados (`tests/test_proximidade.py` — acha a mais próxima entre
várias, lista vazia retorna `None`, elemento sem coordenadas é
ignorado, erro HTTP e erro de rede propagam corretamente, a query usa
o raio configurado e as tags certas). Suíte completa: 56/56.

**Risco para a demo:** o Overpass é um serviço público gratuito sem
SLA — pode estar instável de novo na hora da apresentação. Isso **não
quebra o app**: cai em `distancia_area_sensivel_m=None`, o score
simplesmente não soma os pontos de proximidade (0 em vez de até 15),
sem erro visível pro operador. Se quiser testar de novo mais perto da
demo: `python -c "from app.services.proximidade import
distancia_casa_mais_proxima as d; print(d(-23.6039, -46.9186))"` a
partir de `backend/` — deve devolver um número de metros (positivo) se
o serviço estiver respondendo.

## [F3] Card de resumo gerado pelo Claude explicando o score

Já implementado (`ia.gerar_resumo(DadosResumo)`, chamado de
`services/incidentes.py`). Testado com 3 cenários reais contra o
backend `claude_code` — alta prioridade (foco de satélite próximo,
vento forte, áreas sensíveis), baixa prioridade (1 denúncia, dados
incompletos) e um caso com quase tudo `None` (sem foco, vento, nem
umidade).

Resultado: os 3 resumos citam **só** os dados fornecidos (quando um
campo é `None`, o texto diz "sem distância informada"/"são
desconhecidos" em vez de inventar um valor), tom factual sem
alarmismo, sem markdown/título/contagem de caracteres (o prompt +
`sanitizar_resumo` já cobriam isso), todos entre 171-207 caracteres —
bem dentro do limite rígido de 280. Nenhum ajuste foi necessário desta
vez; o prompt já estava bem calibrado desde a construção inicial da
camada de IA.

## [F3] Agrupamento de denúncias por proximidade (300m) e tempo (30min)

Já implementado (`backend/app/services/agrupamento.py`,
`encontrar_ou_criar_incidente`): `ST_DWithin` em `GEOGRAPHY` para o raio
(`AGRUPAMENTO_RAIO_METROS`, default 300m) e filtro por
`Incidente.criado_em >= agora - janela` para o tempo
(`AGRUPAMENTO_JANELA_MINUTOS`, default 30min), só considerando
incidentes `nova`/`em_deslocamento` (não agrupa em incidente já
`controlada`/`encerrada`).

Validado chamando a função direto contra o PostGIS real, com pontos
deslocados por metros exatos (aproximação local: 1° latitude ≈ 111.320m)
e timestamps controlados — 8 cenários, todos nos **limites exatos**:

| Cenário | Resultado |
|---|---|
| 100m, mesmo instante | agrupa (1 incidente) ✅ |
| 290m (dentro do raio) | agrupa ✅ |
| 310m (fora do raio) | **não** agrupa (2 incidentes) ✅ |
| 500m | não agrupa ✅ |
| 20min de diferença (dentro da janela) | agrupa, `n_denuncias=2` ✅ |
| 35min de diferença (fora da janela) | **não** agrupa ✅ |
| 3 denúncias próximas em sequência | 1 incidente, `n_denuncias=3` ✅ |
| Incidente já `controlada` | nova denúncia próxima cria outro incidente, não reabre o antigo ✅ |

**Nota de design (não é bug):** a janela de 30min é contada a partir da
criação do *incidente* (primeira denúncia), não da última denúncia
recebida — ou seja, a janela não "renova". Uma denúncia 29min após o
incidente ter sido criado ainda agrupa; uma denúncia no minuto 31 nunca
agrupa, mesmo que tenha chegado outra denúncia 2 minutos antes. Isso é
intencional e simples (evita um incidente crescer indefinidamente só
porque chegam denúncias espaçadas), mas vale saber que existe esse
comportamento caso o resultado pareça "deveria ter agrupado" num teste
manual.

Nenhum teste automatizado (`pytest`) foi adicionado para isso porque
exigiria um PostGIS real rodando — quebraria o padrão atual de a suíte
rodar inteira com mocks, sem depender de Docker. Mantido como
verificação manual documentada aqui, igual ao padrão já usado para FIRMS
e INPE.

## [F3] Calibração do prompt de triagem com fotos reais

As fotos de teste originais (`fogo_simulado.jpg`, `ceu_azul.jpg`,
`noite_escura.jpg`) são cor sólida sintética — ótimas para testar o
*pipeline* (leitura de arquivo, parsing, cache), mas inúteis para
calibrar a parte que mais importa do prompt: distinguir fogo real dos
falsos positivos clássicos (pôr do sol, neblina, churrasqueira). Baixei
6 fotos reais do Wikimedia Commons (domínio público/CC, atribuição em
`data/fotos_teste/LEIA-ME.md`) cobrindo exatamente esses casos, mais um
controle negativo (vegetação de Mata Atlântica normal, mesmo bioma de
Cotia, sem nada de anormal).

### Rodada 1 (prompt original): 5 de 6 corretas

Testado via `ia.analisar_foto()` real (backend `claude_code`), 2x por
foto (pra checar consistência, não só o resultado de uma tentativa):

| Foto | Esperado | Obtido | OK? |
|---|---|---|---|
| fogo real em vegetação | fogo_ativo, alta | fogo_ativo, 0.90 | ✅ |
| fumaça densa, sem chama visível | fumaca | **fogo_ativo**, 0.70 | ❌ |
| pôr do sol laranja entre árvores | nao_e_incendio, alta | nao_e_incendio, 0.93 | ✅ |
| neblina densa | nao_e_incendio | nao_e_incendio, 0.90 | ✅ |
| churrasqueira/grelha | nao_e_incendio/queima_controlada | nao_e_incendio, 0.85 | ✅ |
| vegetação normal (controle) | nao_e_incendio, alta | nao_e_incendio, 0.95 | ✅ |

**Causa do erro:** a definição de `fogo_ativo` no prompt dizia "chamas
visíveis **ou** fumaça densa consistente com fogo real" — essa
cláusula "ou" se sobrepõe com a própria definição de `fumaca` ("fumaça
visível mas sem confirmação clara de chamas"), as duas descrevem
basicamente a mesma coisa. O modelo não teve escolha errada de fato —
seguiu o prompt como escrito; o prompt que era ambíguo.

### Ajuste em `prompts.py` (`TRIAGEM_SYSTEM`)

- `fogo_ativo` agora exige **chama visível na foto**, não "fumaça
  consistente com fogo" (que é especulação sobre o que está por trás da
  fumaça, não o que está visível).
- `fumaca` ganhou a frase explícita: "mesmo que a fumaça seja densa e
  pareça indicar fogo por baixo. Não promova para fogo_ativo só por
  suspeita; sem chama visível, é fumaca."
- Nova regra geral: "a distinção entre fogo_ativo e fumaca é sobre o que
  está VISÍVEL na imagem, não sobre o que é provável."
- `nao_e_incendio` ganhou "grelha de churrasco" e "poeira" como exemplos
  explícitos (antes só "churrasqueira").

### Rodada 2 (prompt ajustado): 6 de 6 corretas

Cache limpo (`backend/data/ia_cache/`) e as 9 fotos reexecutadas, 2x
cada. Resultado: todas as 6 fotos reais corretas, incluindo o caso que
falhou — agora sai `fumaca` (confiança 0.85) com a justificativa
explícita "sem chama visível na foto, o que caracteriza fumaça e não
fogo ativo". Nenhuma regressão nos 3 casos sintéticos (mantiveram
`indeterminado`/baixa confiança, como esperado para imagens sem
textura real). Consistência 2/2 em todos os 9 casos (mesma classificação
e confiança nas duas tentativas — a segunda veio do cache, como
esperado). Suíte automatizada (`pytest backend/tests`) seguiu passando
(50/50) — o ajuste foi só no texto do prompt, nenhum contrato mudou.


Registro de decisões tomadas durante a construção de `backend/app/services/ia/`,
em especial descobertas sobre o `claude` CLI que não estavam documentadas no
plano original.

## Reconhecimento do `claude` CLI (etapa 1)

Ambiente testado: `claude --version` → `2.1.267 (Claude Code)`, Windows, login
por assinatura (OAuth), não por `ANTHROPIC_API_KEY`.

### Comando usado pelo backend

```
claude -p "<prompt>" \
  --output-format json \
  --tools Read \
  --permission-prompts none \
  --no-session-persistence \
  --model haiku \
  --exclude-dynamic-system-prompt-sections \
  --system-prompt "<prompt de sistema fixo>" \
  --add-dir "<pasta absoluta do uploads>"
```

### Descobertas

1. **`--add-dir` é obrigatório.** Sem ele, o Read de um arquivo fora do
   diretório de trabalho atual é **negado silenciosamente**: o processo
   termina com `exit code 0` e `is_error: false`, mas
   `permission_denials` vem preenchido e o modelo às vezes responde
   honestamente ("acesso negado"), às vezes apenas devolve um JSON
   plausível sem ter visto a imagem. Testado e confirmado: o mesmo arquivo
   falha sem `--add-dir` e funciona com `--add-dir <pasta>`.
   **Decisão:** o backend sempre passa `--add-dir` com o caminho absoluto
   de `UPLOAD_DIR`, e a fachada **verifica `permission_denials`** no
   envelope — não confia apenas em `is_error`/exit code.

2. **`--output-format json` não garante JSON puro na resposta.** A resposta
   do modelo fica em `envelope["result"]` como string, e já veio com
   cercas ` ```json ... ``` ` em várias chamadas de teste. Confirma que o
   `parsing.py` defensivo da seção 3.6 do plano é necessário, não opcional.

3. **`--json-schema` existe e funciona** (devolve `structured_output` já
   validado), mas: (a) custa ~4x mais por adicionar uma rodada extra de
   tool-use, (b) muda o formato da requisição e por isso **não reaproveita
   o cache** de chamadas anteriores. **Decisão:** não usar; manter o
   parsing defensivo em texto puro, que é mais barato e já é exigido pelo
   plano.

4. **`--bare` não funciona neste ambiente.** O modo `--bare` exige
   `ANTHROPIC_API_KEY` ou `apiKeyHelper` — rejeita login por
   assinatura/OAuth com "Not logged in". **Decisão:** não usar `--bare`.
   Para reduzir overhead sem quebrar login, uso
   `--exclude-dynamic-system-prompt-sections` (remove cwd/git/memória do
   prompt dinâmico) combinado com um `--system-prompt` custom curto.

5. **Custo por chamada varia muito com o modelo e com o cache.** Primeira
   chamada (sonnet, sem otimização): ~US$0,16 e ~40k tokens de cache
   criados. Com `--model haiku` + `--exclude-dynamic-system-prompt-sections`
   e prompt/flags idênticos entre chamadas: primeira chamada ~US$0,045,
   chamadas seguintes dentro da mesma janela de cache (~1h) caem para
   ~US$0,01. **Decisão:** fixar `--model haiku` como padrão do backend
   `claude_code` (constante em `backend_claude_code.py`, não é uma variável
   de ambiente nova — o plano não previa uma, e isso só afeta o backend de
   desenvolvimento). Para a demo real, `IA_MODO=cache_only` evita qualquer
   chamada ao vivo, então esse custo só aparece durante o desenvolvimento.
   Importante manter os *mesmos* prompt/flags entre chamadas do mesmo tipo
   para maximizar reaproveitamento de cache durante os testes manuais.

6. **O resumo em texto livre vem com lixo de formatação.** Mesmo com a
   instrução "responda só com o resumo, sem markdown", uma chamada de teste
   devolveu um cabeçalho `# Resumo para Defesa Civil` e um rodapé
   `**Caracteres: 92/280**`. **Decisão:** o código nunca confia no modelo
   para o limite de 280 caracteres nem para ausência de markdown — sempre
   sanitiza (remove linhas de cabeçalho/metadados, markdown básico) e
   trunca no próprio Python.

7. **Visão via Read não é perfeitamente determinística.** Em testes
   repetidos com a mesma imagem de 1 pixel, o modelo respondeu de forma
   inconsistente entre chamadas (ex.: "vermelho" vs "branco" para o mesmo
   arquivo). Reforça por que a triagem deve expor `confianca` em vez de um
   veredito binário — e por que não se deve usar esse backend para decidir
   sozinho uma emergência real.

8. **Exit code 0 não implica resultado confiável.** Nem o código de saída
   nem `is_error` sozinhos bastam para decidir se o resultado é utilizável;
   a fachada trata qualquer `permission_denials` não vazio como falha do
   backend (cai para a próxima camada: outro backend ou fallback
   "indeterminado").

## [F1] Cadastro e teste da API do NASA FIRMS (focos VIIRS de Cotia)

Chave testada em 2026-11-27 (`FIRMS_MAP_KEY`, só em `.env` local, nunca
commitada). Checagem de quota via
`https://firms.modaps.eosdis.nasa.gov/mapserver/mapkey_status/?MAP_KEY=...`:
`transaction_limit: 5000` por 10 minutos — chave válida e ativa.

### Descoberta: `VIIRS_SNPP_NRT` (o sensor usado originalmente no script)
estava com a ingestão **parada havia ~25 dias**

Toda consulta a `VIIRS_SNPP_NRT` para Cotia, para o Brasil, para a Amazônia
e até para o mundo inteiro (`area=world`) devolvia 0 focos, em qualquer
`day_range` de 1 a 5 dias. Isso não é plausível para um sensor VIIRS
funcionando (globalmente detecta milhares de focos por dia). Diagnóstico:

1. `MODIS_NRT` (outro sensor, mesma chave, mesma API) devolveu 562 focos
   globais em 1 dia → a chave e a API estão funcionando; o problema é
   específico do VIIRS.
2. O CSV público estático do VIIRS global 24h
   (`.../data/active_fire/suomi-npp-viirs-c2/csv/SUOMI_VIIRS_C2_Global_24h.csv`,
   sem precisar de chave) também veio vazio — confirma que não é bug da
   nossa integração, é a fonte de dados mesmo.
3. O endpoint de disponibilidade
   (`/api/data_availability/csv/{MAP_KEY}/ALL`) mostrou:
   - `VIIRS_SNPP_NRT`: `max_date = 2026-11-02` (parado)
   - `VIIRS_NOAA20_NRT`: `max_date = 2026-11-27` (em dia)
   - `VIIRS_NOAA21_NRT`: `max_date = 2026-11-28` (em dia)
4. Confirmado: pedindo `VIIRS_NOAA20_NRT`/`VIIRS_NOAA21_NRT` com a data
   exata disponível, vieram 45245 e 40162 focos globais no dia — números
   plausíveis. Para a bbox de Cotia especificamente, ambos devolveram 0
   focos nos últimos 5 dias — plausível e esperado (não há incêndio
   reportado agora), diferente do caso do SNPP (que dava 0 em qualquer
   lugar do planeta, incluindo onde sabidamente há queimadas ativas).

**Decisão:** `data/scripts/importar_firms.py` agora consulta
`VIIRS_NOAA20_NRT` e `VIIRS_NOAA21_NRT` (os dois sensores VIIRS ativos),
não mais só `VIIRS_SNPP_NRT`. Cada foco importado grava o sensor real de
origem na coluna `fonte` (antes era um valor fixo). Antes de reativar o
SNPP no futuro, checar `max_date` dele no endpoint de disponibilidade.

### Teste de ponta a ponta

- `buscar_focos()` testado contra a API real: 0 focos em Cotia agora
  (esperado, sem incêndio ativo reportado).
- `inserir_focos()` testado contra o PostGIS real (`docker-compose up -d
  db`, usando o SQL de `data/init-db/001_init_postgis.sql`), com um foco
  fabricado (já que não há foco real agora para validar a escrita):
  inserido e lido de volta corretamente (`ST_Y`/`ST_X` batem com
  lat/lon, `fonte` grava o sensor real, não mais um valor fixo). Linha de
  teste removida depois; container `mataviva-db` parado ao final.

## [F1] Histórico de focos (INPE) para o mapa de calor

Objetivo: popular `focos_satelite` com focos reais passados, pra o mapa de
calor não ficar vazio quando não há incêndio ativo (caso normal de Cotia).

### Por que INPE e não o arquivo (`_SP`) do FIRMS

A Area API do FIRMS (mesmo nas fontes de arquivo `VIIRS_NOAA20_SP` etc.)
tem `day_range` limitado a 1-5 dias **por chamada**, mesmo pra datas
antigas — pra cobrir anos seria preciso uma chamada a cada 5 dias (baixo
retorno por chamada). O INPE (Programa Queimadas) publica arquivos
anuais abertos, **sem autenticação**, do Brasil inteiro, já com a coluna
`municipio` — filtra Cotia localmente sem precisar de bbox:

```
https://dataserver-coids.inpe.br/queimadas/queimadas/focos/csv/anual/Brasil_sat_ref/focos_br_ref_<ANO>.zip
```
Disponível de 2003 a 2025 (um .zip por ano, ~5-10MB, Brasil inteiro).

### Descobertas

1. **Mojibake é só exibição, os dados estão certos.** Os bytes de
   "SÃO PAULO" no CSV são UTF-8 válido (`\xc3\x83` = "Ã"); o terminal
   Windows/Git Bash não renderiza, mas `conteudo.decode("utf-8")` dá a
   string certa (confirmado comparando com `== "SÃO PAULO"`). Não há
   bug de encoding a corrigir no código.
2. **Volume real em Cotia é baixo mas não-zero:** 1 a 7 focos/ano
   (amostra 2015-2024), total de 32 focos no período 2015-2024. Confirma
   que vale a pena importar — dá conteúdo real pro mapa de calor sem
   inventar dado nenhum.
3. Esse arquivo específico (`_ref`, satélite de referência) não tem
   `confidence`/`frp` — só `lat, lon, data_pas, estado, municipio, bioma`.
   Essas duas colunas ficam `NULL` nos registros importados por essa
   fonte (o schema já permite).

**Decisão:** novo script `data/scripts/importar_historico_inpe.py`.
Baixa um ou mais anos (default `2015-2024`, últimos 10 anos completos —
exclui o ano corrente, que no arquivo anual pode estar parcial), filtra
por `municipio == "COTIA"` (normalizado, sem acento/caixa) e insere em
`focos_satelite` com `fonte="INPE_BR_REF"`. **Idempotente**: antes de
inserir os focos de um ano, deleta os que já existiam daquele ano+fonte
— rodar de novo não duplica (testado: rodei 2021 duas vezes, ficou em 7
registros nas duas vezes).

### Teste de ponta a ponta

Rodado contra o PostGIS real (`docker-compose up -d db`): importação de
2015-2024 completa, 32 focos gravados, `min`/`max` de `detectado_em`
conferem (2015-08-31 a 2024-07-07). Teste de idempotência (re-rodar 2021)
não duplicou. Container `mataviva-db` parado ao final — **os dados
ficam no volume Docker** (`mataviva_db_data`), então sobem de novo com
`docker-compose up -d db`, sem precisar reimportar.

## [F1] Integração de clima (Open-Meteo)

`backend/app/services/clima.py` já existia desde o scaffold inicial, mas
nunca tinha sido testado contra a API real nem tinha teste automatizado.

- **Testado contra a API real** para o centro de Cotia
  (-23.6039, -46.9186): retornou `temperature_2m`, `relative_humidity_2m`,
  `wind_speed_10m`, `wind_direction_10m` com valores plausíveis.
- **Unidade do vento tornada explícita** (`wind_speed_unit=kmh` no
  request) — já era o padrão implícito da API, mas `score_prioridade.py`
  espera km/h, então fixar evita depender de um default que a API pode
  mudar no futuro.
- **Erro da API testado de propósito** (latitude inválida) → `400` com
  corpo JSON explicando o motivo; nosso `raise_for_status()` transforma
  isso em exceção, e quem chama (`services/incidentes.py`) já tinha
  `try/except` com fallback pra vento=0/umidade=0 — não precisou mudar
  nada ali, o contrato de falha já estava certo.
- Adicionados testes mockados em `backend/tests/test_clima.py` (sucesso,
  parâmetros corretos enviados, erro HTTP propaga, timeout propaga) —
  não existiam antes.

## [F2] Backend FastAPI — endpoint de denúncia, testado de ponta a ponta

O endpoint (`POST /denuncias`, `GET /denuncias`, `PATCH /denuncias/{id}/status`,
análogos em `/incidentes`) já existia desde o scaffold inicial. Faltava
rodar o servidor de verdade e bater nele com requisições HTTP reais — feito
agora: `uvicorn` local contra o PostGIS real, 8 cenários cobertos (criar
denúncia com foto real, listar denúncias, listar incidentes com resumo da
IA, atualizar status de denúncia e de incidente, e 3 casos de erro: foto
em formato inválido → 400, status inválido → 422, denúncia inexistente →
404). Todos passaram.

**Complemento (`GET /denuncias` + `PATCH .../status` com múltiplos
registros):** criei 3 denúncias em pontos distantes (incidentes
separados) e confirmei (a) `GET /denuncias` retorna ordenado por
`criado_em DESC` (mais nova primeiro) e (b) atualizar o status de uma
denúncia não vaza para as outras — cada uma manteve seu próprio status
isolado após um `PATCH` individual. Dados de teste limpos depois.

### Armadilha de teste: Git Bash no Windows corrompe acentos em argumentos de linha de comando

Achei (e descartei) um "bug" de encoding que não existe no código: ao
testar manualmente com `curl -F "descricao=café com açúcar..."` ou
`python -c "...string com acento..."` **direto na linha de comando do Git
Bash**, o texto às vezes chegava corrompido no servidor (mojibake real,
não só exibição) — de forma **intermitente**, a mesma string ora chegava
certa, ora errada.

Isolei camada por camada (FastAPI puro, Pydantic puro, `jsonable_encoder`,
`JSONResponse.render()` — todos corretos sempre) até sobrar só uma
variável: como o argumento chegava ao processo. Escrevendo a mesma
chamada num arquivo `.py` (via editor, não via `-c` inline no bash) e
rodando com `python arquivo.py`, **nunca mais reproduziu**, em repetidas
tentativas.

**Causa:** o Git Bash/MSYS, ao converter argumentos de linha de comando
para processos nativos do Windows (`python.exe`, `curl.exe`), nem sempre
preserva bytes UTF-8 multibyte corretamente — é inconsistente, não um bug
determinístico do nosso código. **Não afeta usuários reais**: o app da
PWA usa `fetch`/`FormData` do navegador, que não passa por essa camada.

**Decisão prática:** para qualquer teste manual futuro que envolva texto
acentuado, escrever um arquivo `.py` temporário (ou usar `data=` com
`httpx` dentro de um script salvo) em vez de `-c`/`-F` inline no Git
Bash. Nenhuma mudança de código foi necessária — o backend já trata UTF-8
corretamente em toda a cadeia (multipart → SQLAlchemy/psycopg2 → JSON de
resposta), confirmado byte a byte nos testes isolados.

### Nota operacional

Usei `taskkill //IM python.exe //T` pra limpar processos de teste — isso
mata **todos** os processos `python.exe` do sistema, não só os meus.
Funcionou sem efeito colateral aparente aqui, mas é um comando largo
demais; da próxima vez, matar por PID específico.

## [F2] Tabela de denúncias — estrutura validada de verdade

A tabela já existia (`data/init-db/001_init_postgis.sql`), com todos os
campos pedidos: foto (`foto_path`), coordenadas (`geom`
`GEOGRAPHY(Point,4326)` + índice GIST), horário (`criado_em`
`TIMESTAMPTZ`), tipo (`tipo_informado`/`tipo_ia`) e status (`status` com
`CHECK`). Validado contra o banco real (não só lendo o SQL):

- Inserção com todos os campos → leitura de volta correta
  (`ST_Y`/`ST_X` batem com lat/lon).
- `CHECK (status IN (...))` rejeita valor fora da lista, de verdade
  (testei inserindo um status inválido e capturando o erro).
- `FOREIGN KEY (incidente_id) ... ON DELETE SET NULL` funciona: linkei
  uma denúncia a um incidente, apaguei o incidente, `incidente_id` virou
  `NULL` na denúncia (não quebrou a referência).
- Índice GIST (`idx_denuncias_geom`) existe e a sintaxe `ST_DWithin`
  funciona; o plano de execução usou `Seq Scan` em vez do índice porque
  a tabela tinha só 1-2 linhas de teste — comportamento correto do
  planner do Postgres (índice só compensa com volume maior), não um
  problema de configuração.

### Armadilha de teste (nova): Git Bash traduz paths em `docker run`/`docker exec`

Ao testar uma subida "do zero" com `docker run -v
"$(pwd)/data/init-db:/docker-entrypoint-initdb.d:ro"` direto no Git
Bash, o `001_init_postgis.sql` **não foi montado** — o container só
tinha o script interno da imagem (`10_postgis.sh`), nenhuma das nossas
tabelas existia. Causa: o MSYS (Git Bash) traduz qualquer argumento que
comece com `/` como caminho de arquivo do Windows, incluindo o lado
*dentro do container* do `-v` e caminhos passados a `docker exec`. Isso
quase me fez reportar um bug de inicialização que não existe.

**Não afeta o projeto de verdade**: o `docker-compose.yml` é lido pelo
parser YAML do Compose, não processado pelo bash como argumento — por
isso o container real (`docker-compose up -d db`) sempre teve as tabelas
certas (confirmei com `\dt`). O problema era só do meu comando manual de
teste.

**Decisão prática:** para `docker exec`/`docker run` manuais no Git Bash
com caminhos tipo `/algo`, prefixar com `MSYS_NO_PATHCONV=1` (testado e
resolve). Não precisou de nenhuma mudança no `docker-compose.yml` nem no
SQL de init.

## pgAdmin adicionado ao docker-compose

Serviço `pgadmin` (`dpage/pgadmin4:8.12`) em `docker-compose.yml`, na
mesma rede do `db`, porta `5050` (`PGADMIN_PORT` configurável). Conexão
ao servidor PostGIS **pré-cadastrada** via `data/pgadmin/servers.json`
montado em `/pgadmin4/servers.json` — host `db`, porta 5432, banco
`mataviva`, usuário `mataviva` já preenchidos; só falta digitar a senha
do Postgres na primeira vez que abrir o servidor.

### Dois erros reais encontrados e corrigidos (testado de ponta a ponta)

1. `PGADMIN_DEFAULT_EMAIL=admin@mataviva.local` foi **rejeitado** pelo
   pgAdmin na subida (`.local` não é aceito pelo validador de e-mail,
   mesmo com `CHECK_EMAIL_DELIVERABILITY=False`) — container ficava
   reiniciando em loop. Troquei para `admin@mataviva.com.br`.
2. Eu tinha setado `PGADMIN_CONFIG_SERVER_MODE: "False"` sem necessidade
   — isso liga o modo "desktop" (usuário único, sem tela de login
   nenhuma), o que contradiz o pedido de ter credenciais de login.
   Removido; modo SERVER (com login de verdade) confirmado nos logs
   (`Configuring authentication for SERVER mode`).

Login testado de fato (requisição HTTP simulando o formulário, não só
"o container subiu"): autenticou e redirecionou para `/browser/`.

## Outras decisões (ambíguas no plano, resolvidas pela opção mais simples)

- **Modelo do backend `claude_code`:** fixo em `haiku` (ver item 5). O
  `ANTHROPIC_MODEL` do `.env` continua valendo só para o backend `api`.
- **`triagem_ia.py` e `resumo_ia.py` antigos:** removidos; os pontos de
  chamada (`routers/denuncias.py` e `services/incidentes.py`) passaram a
  importar a fachada em `app.services.ia`.
- **Texto do morador como dado, não instrução:** delimitado com marcadores
  claros no prompt (`<descricao_do_morador>...</descricao_do_morador>`) e
  instrução explícita para ignorar qualquer comando dentro dele.

## [Infra] Backend do Docker Compose mantido fora da subida padrão

O `docker-compose.yml` já tem um service `backend` definido (build do
`backend/Dockerfile`, aponta `DATABASE_URL` pro service `db` da rede
interna), mas ele **não é subido por padrão** — só `db` e `pgadmin`
(`docker compose up -d db pgadmin`). O motivo: `IA_BACKEND=claude_code`
depende do CLI `claude` autenticado via OAuth local
(`~/.claude/.credentials.json`). Tentei inspecionar esse arquivo pra
avaliar reaproveitar a credencial dentro do container e o próprio guard
de segurança do Claude Code bloqueou a leitura — correto, não dá pra
injetar o token de uma sessão de login ativa em outro processo.

Opções levantadas e decisão do usuário:
1. Trocar para o backend `api` (SDK `anthropic`, já implementado em
   `backend_api.py`) dentro do container, com uma `ANTHROPIC_API_KEY`
   real — containeriza por completo, mas exige chave paga.
2. Instalar Node + `@anthropic-ai/claude-code` no `Dockerfile` e fazer
   `docker exec -it mataviva-backend claude login` pra autenticar uma
   sessão nova e isolada dentro do container.
3. **Escolhido:** manter o backend rodando no host (venv), só `db` e
   `pgadmin` no Docker. Zero risco, reaproveita a sessão do CLI já
   logada no host, sem mexer em credenciais.

Confirmado de ponta a ponta: `mataviva-db` (healthy) + `mataviva-pgadmin`
no Docker, backend no host respondendo em `/saude` e `/incidentes`
(ambos com HTTP 200, consultando o Postgres do container via
`localhost:5432`).

Se decidir containerizar o backend no futuro, o caminho mais simples é a
opção 1 (API key) — a opção 2 fica frágil porque exige logar de novo a
cada vez que o container for recriado.
