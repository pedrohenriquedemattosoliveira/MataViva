import logging
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.core.geo import latitude_longitude
from app.database import get_db
from app.models.denuncia import Denuncia
from app.schemas.denuncia import DenunciaOut, DenunciaStatusUpdate
from app.services.agrupamento import encontrar_ou_criar_incidente
from app.services.incidentes import atualizar_incidente
from app.services.triagem_ia import triar_denuncia

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/denuncias", tags=["denuncias"])

EXTENSOES_PERMITIDAS = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}


def _denuncia_para_out(denuncia: Denuncia) -> DenunciaOut:
    latitude, longitude = latitude_longitude(denuncia.geom)
    return DenunciaOut(
        id=denuncia.id,
        criado_em=denuncia.criado_em,
        latitude=latitude,
        longitude=longitude,
        foto_path=denuncia.foto_path,
        tipo_informado=denuncia.tipo_informado,
        descricao=denuncia.descricao,
        e_incendio=denuncia.e_incendio,
        tipo_ia=denuncia.tipo_ia,
        confianca=float(denuncia.confianca) if denuncia.confianca is not None else None,
        justificativa=denuncia.justificativa,
        incidente_id=denuncia.incidente_id,
        status=denuncia.status,
    )


@router.post("", response_model=DenunciaOut, status_code=201)
def criar_denuncia(
    latitude: float = Form(...),
    longitude: float = Form(...),
    tipo_informado: str | None = Form(None),
    descricao: str | None = Form(None),
    foto: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> DenunciaOut:
    if foto.content_type not in EXTENSOES_PERMITIDAS:
        raise HTTPException(status_code=400, detail="Formato de foto não suportado (use JPEG, PNG ou WebP).")

    foto_bytes = foto.file.read()

    upload_dir = Path(settings.upload_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)
    nome_arquivo = f"{uuid.uuid4()}{EXTENSOES_PERMITIDAS[foto.content_type]}"
    caminho_arquivo = upload_dir / nome_arquivo
    caminho_arquivo.write_bytes(foto_bytes)

    denuncia = Denuncia(
        geom=f"POINT({longitude} {latitude})",
        foto_path=str(caminho_arquivo),
        tipo_informado=tipo_informado,
        descricao=descricao,
        status="nova",
    )

    try:
        triagem = triar_denuncia(foto_bytes, foto.content_type, descricao)
        denuncia.e_incendio = triagem.e_incendio
        denuncia.tipo_ia = triagem.tipo
        denuncia.confianca = triagem.confianca
        denuncia.justificativa = triagem.justificativa
    except Exception:
        logger.warning("Falha na triagem por IA; denúncia seguirá sem classificação automática.", exc_info=True)

    db.add(denuncia)
    db.flush()

    incidente = encontrar_ou_criar_incidente(db, latitude, longitude, datetime.now(timezone.utc))
    denuncia.incidente_id = incidente.id
    db.flush()
    db.refresh(incidente)

    atualizar_incidente(db, incidente)

    db.commit()
    db.refresh(denuncia)
    return _denuncia_para_out(denuncia)


@router.get("", response_model=list[DenunciaOut])
def listar_denuncias(db: Session = Depends(get_db)) -> list[DenunciaOut]:
    denuncias = db.execute(select(Denuncia).order_by(Denuncia.criado_em.desc())).scalars().all()
    return [_denuncia_para_out(d) for d in denuncias]


@router.patch("/{denuncia_id}/status", response_model=DenunciaOut)
def atualizar_status_denuncia(
    denuncia_id: int, atualizacao: DenunciaStatusUpdate, db: Session = Depends(get_db)
) -> DenunciaOut:
    denuncia = db.get(Denuncia, denuncia_id)
    if denuncia is None:
        raise HTTPException(status_code=404, detail="Denúncia não encontrada.")
    denuncia.status = atualizacao.status
    db.commit()
    db.refresh(denuncia)
    return _denuncia_para_out(denuncia)
