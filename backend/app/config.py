from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file="../.env", env_file_encoding="utf-8", extra="ignore")

    database_url: str = "postgresql+psycopg2://mataviva:mataviva@localhost:5432/mataviva"

    anthropic_api_key: str = ""
    anthropic_model: str = "claude-sonnet-5"

    firms_map_key: str = ""
    open_meteo_base_url: str = "https://api.open-meteo.com/v1/forecast"
    overpass_base_url: str = "https://overpass-api.de/api/interpreter"

    upload_dir: str = "./uploads"
    cors_origins: str = "http://localhost:5173,http://localhost:5174"

    agrupamento_raio_metros: int = 300
    agrupamento_janela_minutos: int = 30

    ia_backend: str = "claude_code"
    ia_modo: str = "normal"
    ia_cache_dir: str = "./data/ia_cache"
    ia_timeout_s: int = 60
    ia_max_tentativas: int = 2
    claude_cli_path: str = "claude"

    @property
    def cors_origins_list(self) -> list[str]:
        return [origem.strip() for origem in self.cors_origins.split(",") if origem.strip()]


settings = Settings()
