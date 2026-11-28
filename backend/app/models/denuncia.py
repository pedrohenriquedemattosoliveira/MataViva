from datetime import datetime

from geoalchemy2 import Geography
from sqlalchemy import DateTime, ForeignKey, Integer, Numeric, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Denuncia(Base):
    __tablename__ = "denuncias"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    geom = mapped_column(Geography(geometry_type="POINT", srid=4326), nullable=False)
    foto_path: Mapped[str | None] = mapped_column(Text, nullable=True)
    tipo_informado: Mapped[str | None] = mapped_column(String(50), nullable=True)
    descricao: Mapped[str | None] = mapped_column(Text, nullable=True)
    e_incendio: Mapped[bool | None] = mapped_column(nullable=True)
    tipo_ia: Mapped[str | None] = mapped_column(String(50), nullable=True)
    confianca: Mapped[float | None] = mapped_column(Numeric(4, 3), nullable=True)
    justificativa: Mapped[str | None] = mapped_column(Text, nullable=True)
    incidente_id: Mapped[int | None] = mapped_column(ForeignKey("incidentes.id", ondelete="SET NULL"), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="nova")

    incidente = relationship("Incidente", back_populates="denuncias")
