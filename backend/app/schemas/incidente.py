from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.denuncia import STATUS_VALIDOS, DenunciaOut


class IncidenteStatusUpdate(BaseModel):
    status: str = Field(..., pattern="^(" + "|".join(STATUS_VALIDOS) + ")$")


class ScoreDetalhe(BaseModel):
    n_denuncias: float
    foco_satelite_proximo: float
    vento: float
    umidade: float
    proximidade_sensivel: float
    total: float


class IncidenteOut(BaseModel):
    id: int
    criado_em: datetime
    atualizado_em: datetime
    latitude: float
    longitude: float
    n_denuncias: int
    score: float
    score_detalhe: dict | None
    resumo_ia: str | None
    status: str
    denuncias: list[DenunciaOut] = []

    class Config:
        from_attributes = True
