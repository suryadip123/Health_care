from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
import models
import schemas
from database import get_db

router = APIRouter(prefix="/vitals", tags=["Vital Signs"])


@router.get("/", response_model=List[schemas.VitalSigns])
def list_vitals(
    patient_id: Optional[int] = None,
    limit: int = 50,
    db: Session = Depends(get_db),
):
    query = db.query(models.VitalSigns)
    if patient_id:
        query = query.filter(models.VitalSigns.patient_id == patient_id)
    return query.order_by(models.VitalSigns.recorded_at.desc()).limit(limit).all()


@router.post("/", response_model=schemas.VitalSigns, status_code=201)
def record_vitals(vitals: schemas.VitalSignsCreate, db: Session = Depends(get_db)):
    patient = db.query(models.Patient).filter(models.Patient.id == vitals.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    db_vitals = models.VitalSigns(**vitals.model_dump())
    db.add(db_vitals)
    db.commit()
    db.refresh(db_vitals)
    return db_vitals


@router.get("/patient/{patient_id}", response_model=List[schemas.VitalSigns])
def get_patient_vitals(patient_id: int, limit: int = 10, db: Session = Depends(get_db)):
    if not db.query(models.Patient).filter(models.Patient.id == patient_id).first():
        raise HTTPException(status_code=404, detail="Patient not found")
    return (
        db.query(models.VitalSigns)
        .filter(models.VitalSigns.patient_id == patient_id)
        .order_by(models.VitalSigns.recorded_at.desc())
        .limit(limit)
        .all()
    )


@router.get("/assess/{patient_id}", response_model=schemas.HealthRiskAssessment)
def assess_health_risk(patient_id: int, db: Session = Depends(get_db)):
    if not db.query(models.Patient).filter(models.Patient.id == patient_id).first():
        raise HTTPException(status_code=404, detail="Patient not found")

    latest = (
        db.query(models.VitalSigns)
        .filter(models.VitalSigns.patient_id == patient_id)
        .order_by(models.VitalSigns.recorded_at.desc())
        .first()
    )

    risk_factors: list[str] = []
    recommendations: list[str] = []
    risk_level = "low"
    bmi = None
    bmi_category = None

    if not latest:
        recommendations.append("No recent vitals recorded — schedule a check-up")
        return schemas.HealthRiskAssessment(
            patient_id=patient_id,
            risk_level=risk_level,
            risk_factors=risk_factors,
            recommendations=recommendations,
        )

    if latest.weight and latest.height:
        h = latest.height / 100
        bmi = round(latest.weight / (h ** 2), 1)
        if bmi < 18.5:
            bmi_category = "Underweight"
            risk_factors.append(f"Low BMI ({bmi}) — underweight")
            recommendations.append("Consult a nutritionist for a personalised weight-gain plan")
        elif bmi < 25:
            bmi_category = "Normal"
        elif bmi < 30:
            bmi_category = "Overweight"
            risk_factors.append(f"Elevated BMI ({bmi}) — overweight")
            recommendations.append("Consider a structured diet and exercise programme")
            if risk_level == "low":
                risk_level = "moderate"
        else:
            bmi_category = "Obese"
            risk_factors.append(f"High BMI ({bmi}) — obese")
            recommendations.append("Urgent: consult physician for weight management")
            risk_level = "high"

    if latest.systolic_bp and latest.diastolic_bp:
        if latest.systolic_bp >= 140 or latest.diastolic_bp >= 90:
            risk_factors.append(
                f"Hypertension ({latest.systolic_bp}/{latest.diastolic_bp} mmHg)"
            )
            recommendations.append("Monitor BP daily; reduce sodium and stress")
            risk_level = "high" if latest.systolic_bp >= 160 else "moderate"
        elif latest.systolic_bp >= 130 or latest.diastolic_bp >= 80:
            risk_factors.append("Pre-hypertension detected")
            recommendations.append("Lifestyle modifications recommended")
            if risk_level == "low":
                risk_level = "moderate"

    if latest.heart_rate:
        if latest.heart_rate < 60 or latest.heart_rate > 100:
            risk_factors.append(f"Abnormal heart rate ({latest.heart_rate} bpm)")
            recommendations.append("Consult a cardiologist for evaluation")
            if risk_level == "low":
                risk_level = "moderate"

    if latest.oxygen_saturation and latest.oxygen_saturation < 95:
        risk_factors.append(f"Low SpO₂ ({latest.oxygen_saturation}%)")
        recommendations.append("Seek immediate medical attention")
        risk_level = "high"

    if latest.glucose_level:
        if latest.glucose_level > 126:
            risk_factors.append(f"Elevated fasting glucose ({latest.glucose_level} mg/dL) — possible diabetes")
            recommendations.append("Consult endocrinologist; monitor glucose levels regularly")
            risk_level = "high"
        elif latest.glucose_level > 100:
            risk_factors.append("Pre-diabetic glucose levels")
            recommendations.append("Dietary changes and regular monitoring recommended")
            if risk_level == "low":
                risk_level = "moderate"

    if not risk_factors:
        recommendations.append("All vitals within normal range — maintain healthy lifestyle")

    return schemas.HealthRiskAssessment(
        patient_id=patient_id,
        risk_level=risk_level,
        risk_factors=risk_factors,
        recommendations=recommendations,
        bmi=bmi,
        bmi_category=bmi_category,
    )
