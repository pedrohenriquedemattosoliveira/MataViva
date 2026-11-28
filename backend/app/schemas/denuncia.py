from datetime import datetime

from pydantic import BaseModel, Field

STATUS_VALIDOS = ("nova", "em_deslocamento", "controlada", "encerrada", "descartada")


class DenunciaCreate(BaseModel):
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    tipo_informado: str | None = None
    descricao: str | None = None


class DenunciaStatusUpdate(BaseModel):
    status: str = Field(..., pattern="^(" + "|".join(STATUS_VALIDOS) + ")$")


class DenunciaOut(BaseModel):
    id: int
    criado_em: datetime
    latitude: float
    longitude: float
    foto_path: str | None
    tipo_informado: str | None
    descricao: str | None
    e_incendio: bool | None
    tipo_ia: str | None
    confianca: float | None
    justificativa: str | None
    incidente_id: int | None
    status: str

    class Config:
        from_attributes = True
