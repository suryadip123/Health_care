from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from datetime import datetime, timedelta
from sqlalchemy.orm import Session

import models
import database
from routers import patients, appointments, vitals

models.Base.metadata.create_all(bind=database.engine)

app = FastAPI(
    title="Healthcare Management System",
    description=(
        "REST API for managing patients, appointments, and health monitoring "
        "in a clinical or hospital setting."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(patients.router)
app.include_router(appointments.router)
app.include_router(vitals.router)


@app.get("/", tags=["Root"])
def root():
    return {
        "service": "Healthcare Management System",
        "version": "1.0.0",
        "status": "operational",
        "docs": "/docs",
        "redoc": "/redoc",
    }


@app.get("/dashboard", tags=["Dashboard"])
def dashboard():
    db: Session = database.SessionLocal()
    try:
        now = datetime.utcnow()
        today = now.replace(hour=0, minute=0, second=0, microsecond=0)
        week_start = today - timedelta(days=today.weekday())

        total_patients = db.query(models.Patient).count()
        total_appointments = db.query(models.Appointment).count()
        today_appointments = (
            db.query(models.Appointment)
            .filter(models.Appointment.appointment_date >= today)
            .count()
        )
        week_appointments = (
            db.query(models.Appointment)
            .filter(models.Appointment.appointment_date >= week_start)
            .count()
        )
        recent_patients = (
            db.query(models.Patient)
            .order_by(models.Patient.created_at.desc())
            .limit(5)
            .all()
        )
        upcoming = (
            db.query(models.Appointment)
            .filter(
                models.Appointment.appointment_date >= now,
                models.Appointment.status == "scheduled",
            )
            .order_by(models.Appointment.appointment_date)
            .limit(5)
            .all()
        )

        return {
            "stats": {
                "total_patients": total_patients,
                "total_appointments": total_appointments,
                "appointments_today": today_appointments,
                "appointments_this_week": week_appointments,
            },
            "recent_patients": [
                {
                    "id": p.id,
                    "name": f"{p.first_name} {p.last_name}",
                    "email": p.email,
                    "blood_type": p.blood_type,
                    "created_at": p.created_at.isoformat(),
                }
                for p in recent_patients
            ],
            "upcoming_appointments": [
                {
                    "id": a.id,
                    "patient_id": a.patient_id,
                    "doctor": a.doctor_name,
                    "department": a.department,
                    "date": a.appointment_date.isoformat(),
                    "reason": a.reason,
                }
                for a in upcoming
            ],
        }
    finally:
        db.close()


@app.post("/seed", tags=["Utilities"])
def seed_demo_data():
    """Populate the database with sample patients, appointments, and vitals."""
    db: Session = database.SessionLocal()
    try:
        if db.query(models.Patient).count() > 0:
            return {"message": "Demo data already exists — skipping seed"}

        now = datetime.utcnow()

        sample_patients = [
            models.Patient(
                first_name="John", last_name="Smith",
                date_of_birth="1985-03-15", gender="Male",
                email="john.smith@example.com", phone="+1-555-0101",
                address="42 Maple St, Boston, MA 02101",
                blood_type="O+", allergies="Penicillin",
                medical_history="Hypertension diagnosed 2020, managed with Lisinopril",
            ),
            models.Patient(
                first_name="Sarah", last_name="Johnson",
                date_of_birth="1992-07-22", gender="Female",
                email="sarah.johnson@example.com", phone="+1-555-0102",
                address="8 Oak Ave, Cambridge, MA 02139",
                blood_type="A+", allergies="None known",
                medical_history="Type 2 Diabetes diagnosed 2021",
            ),
            models.Patient(
                first_name="Michael", last_name="Chen",
                date_of_birth="1978-11-08", gender="Male",
                email="m.chen@example.com", phone="+1-555-0103",
                address="15 Elm Rd, Somerville, MA 02143",
                blood_type="B+", allergies="Sulfa drugs",
                medical_history="Childhood asthma (well-controlled); appendectomy 2005",
            ),
            models.Patient(
                first_name="Emily", last_name="Davis",
                date_of_birth="2001-05-30", gender="Female",
                email="emily.davis@example.com", phone="+1-555-0104",
                address="3 Pine Lane, Brookline, MA 02445",
                blood_type="AB-", allergies="Latex",
                medical_history="No significant history",
            ),
        ]

        for p in sample_patients:
            db.add(p)
        db.flush()

        appts = [
            models.Appointment(
                patient_id=sample_patients[0].id,
                doctor_name="Dr. Emily Rodriguez", department="Cardiology",
                appointment_date=now + timedelta(days=2),
                reason="Blood pressure follow-up", status="scheduled",
            ),
            models.Appointment(
                patient_id=sample_patients[1].id,
                doctor_name="Dr. James Wilson", department="Endocrinology",
                appointment_date=now + timedelta(days=5),
                reason="Diabetes management review", status="scheduled",
            ),
            models.Appointment(
                patient_id=sample_patients[2].id,
                doctor_name="Dr. Lisa Park", department="Pulmonology",
                appointment_date=now - timedelta(days=3),
                reason="Routine asthma assessment", status="completed",
                notes="Lung function stable; continue current inhaler regimen",
            ),
            models.Appointment(
                patient_id=sample_patients[3].id,
                doctor_name="Dr. Kevin Osei", department="General Practice",
                appointment_date=now + timedelta(days=1),
                reason="Annual wellness exam", status="scheduled",
            ),
        ]
        for a in appts:
            db.add(a)

        vitals_records = [
            models.VitalSigns(
                patient_id=sample_patients[0].id,
                heart_rate=78, systolic_bp=148, diastolic_bp=94,
                temperature=36.8, oxygen_saturation=98.0,
                weight=87.0, height=178.0, glucose_level=95,
            ),
            models.VitalSigns(
                patient_id=sample_patients[1].id,
                heart_rate=84, systolic_bp=122, diastolic_bp=79,
                temperature=36.6, oxygen_saturation=97.5,
                weight=68.0, height=165.0, glucose_level=142,
            ),
            models.VitalSigns(
                patient_id=sample_patients[2].id,
                heart_rate=70, systolic_bp=118, diastolic_bp=76,
                temperature=36.5, oxygen_saturation=96.2,
                weight=75.0, height=172.0, glucose_level=88,
            ),
            models.VitalSigns(
                patient_id=sample_patients[3].id,
                heart_rate=65, systolic_bp=112, diastolic_bp=72,
                temperature=36.4, oxygen_saturation=99.0,
                weight=58.0, height=162.0, glucose_level=82,
            ),
        ]
        for v in vitals_records:
            db.add(v)

        db.commit()
        return {
            "message": "Demo data seeded successfully",
            "patients": len(sample_patients),
            "appointments": len(appts),
            "vitals": len(vitals_records),
        }
    finally:
        db.close()
