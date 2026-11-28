from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.geo import latitude_longitude
from app.database import get_db
from app.models.incidente import Incidente
from app.routers.denuncias import _denuncia_para_out
from app.schemas.incidente import IncidenteOut, IncidenteStatusUpdate

router = APIRouter(prefix="/incidentes", tags=["incidentes"])


def _incidente_para_out(incidente: Incidente) -> IncidenteOut:
    latitude, longitude = latitude_longitude(incidente.centro)
    return IncidenteOut(
        id=incidente.id,
        criado_em=incidente.criado_em,
        atualizado_em=incidente.atualizado_em,
        latitude=latitude,
        longitude=longitude,
        n_denuncias=incidente.n_denuncias,
        score=float(incidente.score),
        score_detalhe=incidente.score_detalhe,
        resumo_ia=incidente.resumo_ia,
        status=incidente.status,
        denuncias=[_denuncia_para_out(d) for d in incidente.denuncias],
    )


@router.get("", response_model=list[IncidenteOut])
def listar_incidentes(db: Session = Depends(get_db)) -> list[IncidenteOut]:
    incidentes = (
        db.execute(
            select(Incidente).options(selectinload(Incidente.denuncias)).order_by(Incidente.score.desc())
        )
        .scalars()
        .all()
    )
    return [_incidente_para_out(i) for i in incidentes]


@router.get("/{incidente_id}", response_model=IncidenteOut)
def obter_incidente(incidente_id: int, db: Session = Depends(get_db)) -> IncidenteOut:
    incidente = db.get(Incidente, incidente_id)
    if incidente is None:
        raise HTTPException(status_code=404, detail="Incidente não encontrado.")
    return _incidente_para_out(incidente)


@router.patch("/{incidente_id}/status", response_model=IncidenteOut)
def atualizar_status_incidente(
    incidente_id: int, atualizacao: IncidenteStatusUpdate, db: Session = Depends(get_db)
) -> IncidenteOut:
    incidente = db.get(Incidente, incidente_id)
    if incidente is None:
        raise HTTPException(status_code=404, detail="Incidente não encontrado.")
    incidente.status = atualizacao.status
    db.commit()
    db.refresh(incidente)
    return _incidente_para_out(incidente)
