from datetime import datetime

from pydantic import BaseModel


class FocoSateliteOut(BaseModel):
    id: int
    detectado_em: datetime
    latitude: float
    longitude: float
    fonte: str
    confianca: str | None
    frp: float | None

    class Config:
        from_attributes = True
