from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.geo import latitude_longitude
from app.database import get_db
from app.models.foco_satelite import FocoSatelite
from app.schemas.foco_satelite import FocoSateliteOut

router = APIRouter(prefix="/focos", tags=["focos"])


def _foco_para_out(foco: FocoSatelite) -> FocoSateliteOut:
    latitude, longitude = latitude_longitude(foco.geom)
    return FocoSateliteOut(
        id=foco.id,
        detectado_em=foco.detectado_em,
        latitude=latitude,
        longitude=longitude,
        fonte=foco.fonte,
        confianca=foco.confianca,
        frp=float(foco.frp) if foco.frp is not None else None,
    )


@router.get("", response_model=list[FocoSateliteOut])
def listar_focos(db: Session = Depends(get_db)) -> list[FocoSateliteOut]:
    focos = db.execute(select(FocoSatelite).order_by(FocoSatelite.detectado_em.desc())).scalars().all()
    return [_foco_para_out(f) for f in focos]
