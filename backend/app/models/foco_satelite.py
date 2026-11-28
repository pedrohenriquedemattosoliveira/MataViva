from datetime import datetime

from geoalchemy2 import Geography
from sqlalchemy import DateTime, Integer, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class FocoSatelite(Base):
    __tablename__ = "focos_satelite"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    detectado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    geom = mapped_column(Geography(geometry_type="POINT", srid=4326), nullable=False)
    fonte: Mapped[str] = mapped_column(String(30), default="FIRMS_VIIRS")
    confianca: Mapped[str | None] = mapped_column(String(20), nullable=True)
    frp: Mapped[float | None] = mapped_column(Numeric(8, 2), nullable=True)
