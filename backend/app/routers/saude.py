from fastapi import APIRouter

router = APIRouter(tags=["saude"])


@router.get("/saude")
def saude() -> dict:
    return {"status": "ok"}
