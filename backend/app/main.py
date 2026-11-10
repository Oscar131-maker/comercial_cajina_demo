from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .api import router
from .database import Base, SessionLocal, engine
from .seed import seed

app = FastAPI(title="Comercial Cajina — Demo operativo")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

Base.metadata.create_all(bind=engine)
db = SessionLocal()
try:
    seed(db)
finally:
    db.close()

app.include_router(router)

# En producción (Railway) el frontend compilado se sirve desde aquí mismo.
DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if DIST.exists():
    app.mount("/", StaticFiles(directory=str(DIST), html=True), name="spa")
