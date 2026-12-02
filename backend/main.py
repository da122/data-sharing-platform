from app.api.npi import router as npi_router
from app.api.ontology import router as ontology_router
from app.api.mappings import router as mappings_router
from app.api.auth import router as auth_router
from app.db import init_db
from app.db import init_db, SessionLocal
from app.services.bootstrap import create_initial_admin
from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
import pandas as pd
import io

app = FastAPI(
    title="NPI Manufacturing Data Sharing Platform",
    version="1.0"
)

app.include_router(npi_router)
app.include_router(ontology_router)
app.include_router(mappings_router)
app.include_router(auth_router)

@app.on_event("startup")
def startup_event():
    init_db()

    db = SessionLocal()

    try:
        create_initial_admin(db)
    finally:
        db.close()

@app.get("/")
def home():
    return {"message": "Data Sharing Platform API is running"}

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def home():
    return {
        "platform": "Data Sharing Platform",
        "status": "online"
    }

@app.get("/health")
def health():
    return {"status": "healthy"}

@app.get("/api/organizations")
def organizations():
    return [
        {"id": 1, "name": "Hospital A"},
        {"id": 2, "name": "Research Institute B"},
        {"id": 3, "name": "Healthcare Provider C"}
    ]

@app.post("/api/harmonize")
async def harmonize(file: UploadFile = File(...)):
    if not file.filename.lower().endswith(".csv"):
        return {"error": "Please upload a CSV file"}

    content = await file.read()
    df = pd.read_csv(io.BytesIO(content))

    # Syntactic harmonization
    df.columns = [
        c.strip().lower().replace(" ", "_")
        for c in df.columns
    ]

    # Semantic field mapping
    mappings = {
        "subject": "patient_id",
        "personid": "patient_id",
        "patientid": "patient_id",
        "dob": "date_of_birth",
        "birth_date": "date_of_birth",
        "bodyweight": "body_weight",
        "weight_kg": "body_weight"
    }

    df = df.rename(columns=mappings)

    # Example unit harmonization
    if "weight_g" in df.columns:
        df["body_weight"] = (
            pd.to_numeric(df["weight_g"], errors="coerce") / 1000
        )
        df = df.drop(columns=["weight_g"])

    if "body_weight" in df.columns:
        if file.filename.lower().startswith("research"):
            df["body_weight"] = (pd.to_numeric(df["body_weight"], errors="coerce") / 1000)

    return {
        "message": "Harmonization completed",
        "rows": len(df),
        "columns": list(df.columns),
        "data": df.fillna("").to_dict(orient="records")
    }
