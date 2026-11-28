# Modelo de dados (PostGIS)

SQL de inicialização: `data/init-db/001_init_postgis.sql` (executado
automaticamente pelo container do Postgres na primeira subida).

## `denuncias`

| Coluna | Tipo | Observação |
|---|---|---|
| id | SERIAL PK | |
| criado_em | TIMESTAMPTZ | default `now()` |
| geom | GEOGRAPHY(Point, 4326) | localização informada pelo morador |
| foto_path | TEXT | caminho do arquivo salvo em `uploads/` |
| tipo_informado | VARCHAR(50) | tipo escolhido pelo morador no app |
| descricao | TEXT | descrição curta opcional |
| e_incendio | BOOLEAN | resultado da triagem por IA |
| tipo_ia | VARCHAR(50) | tipo segundo a IA |
| confianca | NUMERIC(4,3) | 0 a 1 |
| justificativa | TEXT | explicação da IA |
| incidente_id | INTEGER FK → incidentes | grupo ao qual pertence |
| status | VARCHAR(20) | `nova`, `em_deslocamento`, `controlada`, `encerrada`, `descartada` |

Índices: GIST em `geom`, B-tree em `criado_em` e `incidente_id`.

## `incidentes`

| Coluna | Tipo | Observação |
|---|---|---|
| id | SERIAL PK | |
| criado_em / atualizado_em | TIMESTAMPTZ | |
| centro | GEOGRAPHY(Point, 4326) | ponto de referência do grupo (primeira denúncia) |
| n_denuncias | INTEGER | quantas denúncias foram agrupadas |
| score | NUMERIC(6,2) | 0–100, regra transparente |
| score_detalhe | JSONB | breakdown por critério (ver `score_prioridade.py`) |
| resumo_ia | TEXT | resumo gerado pelo Claude |
| status | VARCHAR(20) | `nova`, `em_deslocamento`, `controlada`, `encerrada` |

Índices: GIST em `centro`, B-tree em `status` e `score`.

## `focos_satelite`

| Coluna | Tipo | Observação |
|---|---|---|
| id | SERIAL PK | |
| detectado_em | TIMESTAMPTZ | data/hora de detecção (FIRMS) |
| geom | GEOGRAPHY(Point, 4326) | |
| fonte | VARCHAR(30) | ex: `FIRMS_VIIRS` |
| confianca | VARCHAR(20) | confiança reportada pela fonte |
| frp | NUMERIC(8,2) | Fire Radiative Power |

Índices: GIST em `geom`, B-tree em `detectado_em`.

## Por que GEOGRAPHY e não GEOMETRY?

`GEOGRAPHY` calcula distâncias em metros sobre a esfera (WGS84) sem precisar
reprojetar manualmente — importante para `ST_DWithin`/`ST_Distance` usados no
agrupamento de duplicatas e na busca por focos de satélite próximos.
