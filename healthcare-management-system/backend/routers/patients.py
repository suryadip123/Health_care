from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
import models
import schemas
from database import get_db

router = APIRouter(prefix="/patients", tags=["Patients"])


@router.get("/", response_model=List[schemas.Patient])
def list_patients(
    skip: int = 0,
    limit: int = 100,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
):
    query = db.query(models.Patient)
    if search:
        term = f"%{search}%"
        query = query.filter(
            models.Patient.first_name.ilike(term)
            | models.Patient.last_name.ilike(term)
            | models.Patient.email.ilike(term)
        )
    return query.order_by(models.Patient.created_at.desc()).offset(skip).limit(limit).all()


@router.post("/", response_model=schemas.Patient, status_code=201)
def create_patient(patient: schemas.PatientCreate, db: Session = Depends(get_db)):
    if patient.email:
        existing = db.query(models.Patient).filter(models.Patient.email == patient.email).first()
        if existing:
            raise HTTPException(status_code=400, detail="Email already registered")
    db_patient = models.Patient(**patient.model_dump())
    db.add(db_patient)
    db.commit()
    db.refresh(db_patient)
    return db_patient


@router.get("/{patient_id}", response_model=schemas.Patient)
def get_patient(patient_id: int, db: Session = Depends(get_db)):
    patient = db.query(models.Patient).filter(models.Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    return patient


@router.put("/{patient_id}", response_model=schemas.Patient)
def update_patient(
    patient_id: int, updates: schemas.PatientUpdate, db: Session = Depends(get_db)
):
    patient = db.query(models.Patient).filter(models.Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    for field, value in updates.model_dump(exclude_unset=True).items():
        setattr(patient, field, value)
    db.commit()
    db.refresh(patient)
    return patient


@router.delete("/{patient_id}", status_code=204)
def delete_patient(patient_id: int, db: Session = Depends(get_db)):
    patient = db.query(models.Patient).filter(models.Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    db.delete(patient)
    db.commit()
