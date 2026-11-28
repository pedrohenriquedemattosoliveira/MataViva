-- MataViva — inicialização do banco (PostGIS)
-- Executado automaticamente pelo docker-entrypoint-initdb.d na primeira subida do container.

CREATE EXTENSION IF NOT EXISTS postgis;

-- =========================================================
-- incidentes: agrupamento de uma ou mais denúncias próximas
-- =========================================================
CREATE TABLE IF NOT EXISTS incidentes (
    id              SERIAL PRIMARY KEY,
    criado_em       TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em   TIMESTAMPTZ NOT NULL DEFAULT now(),
    centro          GEOGRAPHY(Point, 4326) NOT NULL,
    n_denuncias     INTEGER NOT NULL DEFAULT 0,
    score           NUMERIC(6, 2) NOT NULL DEFAULT 0,
    score_detalhe   JSONB,
    resumo_ia       TEXT,
    status          VARCHAR(20) NOT NULL DEFAULT 'nova'
                        CHECK (status IN ('nova', 'em_deslocamento', 'controlada', 'encerrada'))
);

CREATE INDEX IF NOT EXISTS idx_incidentes_centro ON incidentes USING GIST (centro);
CREATE INDEX IF NOT EXISTS idx_incidentes_status ON incidentes (status);
CREATE INDEX IF NOT EXISTS idx_incidentes_score ON incidentes (score DESC);

-- =========================================================
-- denuncias: relatos individuais enviados pelos moradores
-- =========================================================
CREATE TABLE IF NOT EXISTS denuncias (
    id              SERIAL PRIMARY KEY,
    criado_em       TIMESTAMPTZ NOT NULL DEFAULT now(),
    geom            GEOGRAPHY(Point, 4326) NOT NULL,
    foto_path       TEXT,
    tipo_informado  VARCHAR(50),
    descricao       TEXT,
    e_incendio      BOOLEAN,
    tipo_ia         VARCHAR(50),
    confianca       NUMERIC(4, 3),
    justificativa   TEXT,
    incidente_id    INTEGER REFERENCES incidentes(id) ON DELETE SET NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'nova'
                        CHECK (status IN ('nova', 'em_deslocamento', 'controlada', 'encerrada', 'descartada'))
);

CREATE INDEX IF NOT EXISTS idx_denuncias_geom ON denuncias USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_denuncias_criado_em ON denuncias (criado_em);
CREATE INDEX IF NOT EXISTS idx_denuncias_incidente_id ON denuncias (incidente_id);

-- =========================================================
-- focos_satelite: focos de calor (NASA FIRMS / INPE)
-- =========================================================
CREATE TABLE IF NOT EXISTS focos_satelite (
    id              SERIAL PRIMARY KEY,
    detectado_em    TIMESTAMPTZ NOT NULL,
    geom            GEOGRAPHY(Point, 4326) NOT NULL,
    fonte           VARCHAR(30) NOT NULL DEFAULT 'FIRMS_VIIRS',
    confianca       VARCHAR(20),
    frp             NUMERIC(8, 2)
);

CREATE INDEX IF NOT EXISTS idx_focos_satelite_geom ON focos_satelite USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_focos_satelite_detectado_em ON focos_satelite (detectado_em);
