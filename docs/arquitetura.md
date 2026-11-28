# Arquitetura — MataViva

## Visão geral

```
┌─────────────────┐     foto + GPS      ┌──────────────┐
│  PWA do cidadão  │ ───────────────────▶│   Backend    │
│ (frontend-cidadao)│                     │  (FastAPI)   │
└─────────────────┘                     └──────┬───────┘
                                                │
                     ┌──────────────────────────┼──────────────────────────┐
                     │                          │                          │
               Triagem IA                 Agrupamento              Dados externos
            (Claude, visão)              (PostGIS, raio+tempo)   (FIRMS, Open-Meteo)
                     │                          │                          │
                     └──────────────┬───────────┴──────────────────────────┘
                                    ▼
                          Score de prioridade
                          (regra transparente)
                                    │
                                    ▼
                         Resumo em linguagem natural
                              (Claude, texto)
                                    │
                                    ▼
                     ┌──────────────────────────┐
                     │   Dashboard (React)      │
                     │ mapa de calor + lista    │
                     └──────────────────────────┘
```

## Componentes

### 1. PWA do cidadão (`frontend-cidadao/`)
Formulário único: foto (câmera do celular), geolocalização automática, tipo e
descrição curta. Aviso fixo "ligue 193" e aviso para manter distância do fogo.
Tela de confirmação com o protocolo da denúncia. Service Worker cacheia o
shell da aplicação para funcionar como app instalável.

### 2. Backend (`backend/`)
API FastAPI. Responsabilidades:
- Receber denúncias (`POST /denuncias`), salvar foto e localização.
- Chamar a triagem por IA (Claude, visão) de forma best-effort — se falhar,
  a denúncia ainda é salva, só sem classificação automática.
- Agrupar a denúncia a um incidente existente (ou criar um novo) via PostGIS.
- Recalcular o score do incidente (clima + foco de satélite + regra).
- Gerar o resumo do incidente (Claude, texto).
- Expor os incidentes para o dashboard (`GET /incidentes`) e permitir mudança
  de status (`PATCH /denuncias/{id}/status`, `PATCH /incidentes/{id}/status`).

### 3. Banco (PostgreSQL + PostGIS)
Ver `docs/modelo-dados.md`. Três tabelas: `denuncias`, `incidentes`,
`focos_satelite`, todas com colunas `GEOGRAPHY(Point, 4326)` e índices GIST.

### 4. Camada de IA (`backend/app/services/ia/`)
Fachada única (`ia/__init__.py`) por onde passa toda chamada de IA do
projeto — triagem de foto e resumo de incidente. Ordem de resolução:
cache em disco → backend configurado (`IA_BACKEND=claude_code|api`) →
fallback "indeterminado". Nenhuma falha de IA chega ao endpoint como
exceção. Dois backends com o mesmo contrato:
- `claude_code`: CLI local (`claude -p`), sem chave de API — uso restrito a
  desenvolvimento/demo.
- `api`: SDK `anthropic`, com `ANTHROPIC_API_KEY` — fallback e caminho
  futuro.

A triagem devolve `{e_incendio, tipo, confianca, justificativa, origem}`.
É **triagem com confiança**, não veredito — o objetivo é distinguir fogo
real de fumaça/pôr do sol/neblina/churrasqueira/queima controlada, não
autorizar ou negar uma emergência. Detalhes de implementação (flags do
CLI, parsing defensivo, cache) em `docs/decisoes.md`.

### 5. Agrupamento de duplicatas (`backend/app/services/agrupamento.py`)
Usa `ST_DWithin` em `GEOGRAPHY` para achar um incidente "nova"/"em
deslocamento" criado dentro da janela de tempo configurada
(`AGRUPAMENTO_JANELA_MINUTOS`) e dentro do raio configurado
(`AGRUPAMENTO_RAIO_METROS`). Se não achar, cria um novo incidente.

### 6. Score de prioridade (`backend/app/services/score_prioridade.py`)
Regra transparente e auditável (soma de pesos documentados no próprio
arquivo). O LLM **não** decide o score — ele só explica o resultado via
`ia.gerar_resumo()`.

### 7. Dashboard (`dashboard/`)
React + Leaflet + leaflet.heat. Mapa de calor com os incidentes (peso =
score), lista ordenada por prioridade, botão de avançar status por card.
Atualiza por polling (15s) — suficiente para a demo do hackathon.

## Dados externos

| Fonte | Uso | Observação |
|---|---|---|
| NASA FIRMS (VIIRS) | Focos de calor por satélite | Requer `FIRMS_MAP_KEY`; importação em `data/scripts/importar_firms.py` |
| Open-Meteo | Vento, umidade, temperatura | Sem chave necessária |
| OpenStreetMap/Overpass | Proximidade de casas/escolas/mananciais | Não implementado no MVP (`distancia_area_sensivel_m` fica `None`) |
| INPE Queimadas | Histórico | Não implementado no MVP |

## Fora do escopo do MVP

- Denúncia anônima + limite por dispositivo
- Envio offline (fila + background sync)
- Relatório diário gerado pelo Claude
- Cruzamento com OSM/Overpass para áreas sensíveis
- Modelo de risco de desmatamento (próximo passo, fora do MVP)
