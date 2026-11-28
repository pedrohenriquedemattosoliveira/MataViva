# MataViva

Plataforma de **apoio** à resposta a incêndios em vegetação no município de Cotia (SP). Moradores denunciam incêndios pelo celular, a IA (Claude) faz a triagem da denúncia, o sistema agrupa duplicatas, cruza com focos de calor de satélite e clima, calcula uma prioridade por regra transparente e mostra tudo em um dashboard com mapa de calor para a Defesa Civil / Meio Ambiente municipal.

> ⚠️ Esta plataforma **não substitui o 193** (Corpo de Bombeiros, acionamento estadual em SP). Ela é uma ferramenta de apoio operacional para a Defesa Civil e Meio Ambiente de Cotia.

## Fluxo

```
Morador denuncia (PWA)
      │  foto + geolocalização + tipo + descrição
      ▼
Backend recebe a denúncia
      │
      ▼
Triagem por IA (Claude, visão)
      │  {e_incendio, tipo, confianca, justificativa}
      ▼
Agrupamento de duplicatas (PostGIS, ~300m / ~30min)
      │
      ▼
Cruzamento com focos FIRMS + clima (Open-Meteo)
      │
      ▼
Score de prioridade (regra transparente)
      │
      ▼
Card de resumo gerado pela IA (Claude)
      │
      ▼
Dashboard (mapa de calor + lista priorizada)
      │
      ▼
Operador atualiza status (nova → em deslocamento → controlada)
```

## Estrutura do repositório

```
.
├── backend/              API (FastAPI + PostGIS + Claude)
├── frontend-cidadao/     PWA do morador (denúncia)
├── dashboard/            Painel da Defesa Civil / Meio Ambiente (React + Leaflet)
├── data/                 Scripts de dados externos, seeds, SQL de inicialização
├── docs/                 Arquitetura, modelo de dados, fluxo, pitch
├── docker-compose.yml    Orquestra banco (PostGIS) + backend
├── .env.example          Variáveis de ambiente necessárias
└── .gitignore
```

## Como rodar localmente

1. Copie `.env.example` para `.env` e preencha as chaves (`ANTHROPIC_API_KEY`, `FIRMS_MAP_KEY`).
2. Suba banco + backend:
   ```bash
   docker-compose up --build
   ```
3. Rode a PWA do cidadão:
   ```bash
   cd frontend-cidadao
   npm install
   npm run dev
   ```
4. Rode o dashboard:
   ```bash
   cd dashboard
   npm install
   npm run dev
   ```

A API fica em `http://localhost:8000` (docs interativas em `/docs`).

## Tecnologias

- **Backend**: Python, FastAPI, Pydantic, SQLAlchemy + GeoAlchemy2
- **Banco**: PostgreSQL + PostGIS (GEOGRAPHY, índices GIST)
- **IA**: Claude (SDK `anthropic`) para triagem por visão e geração de resumos
- **Dados externos**: NASA FIRMS, INPE Queimadas, Open-Meteo, OpenStreetMap/Overpass
- **PWA**: HTML/JS + Vite + Tailwind, câmera e geolocalização do navegador, Service Worker
- **Dashboard**: React + Vite + Tailwind + Leaflet/leaflet.heat
- **Infra**: Docker / docker-compose

Veja `docs/arquitetura.md` para detalhes de cada componente e `docs/modelo-dados.md` para o esquema do banco.
