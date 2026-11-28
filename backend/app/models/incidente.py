from datetime import datetime

from geoalchemy2 import Geography
from sqlalchemy import DateTime, Integer, Numeric, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Incidente(Base):
    __tablename__ = "incidentes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    atualizado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    centro = mapped_column(Geography(geometry_type="POINT", srid=4326), nullable=False)
    n_denuncias: Mapped[int] = mapped_column(Integer, default=0)
    score: Mapped[float] = mapped_column(Numeric(6, 2), default=0)
    score_detalhe: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    resumo_ia: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="nova")

    denuncias = relationship("Denuncia", back_populates="incidente")
