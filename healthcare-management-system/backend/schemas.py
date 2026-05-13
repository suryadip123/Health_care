from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class PatientCreate(BaseModel):
    first_name: str
    last_name: str
    date_of_birth: str
    gender: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    blood_type: Optional[str] = None
    allergies: Optional[str] = None
    medical_history: Optional[str] = None


class PatientUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    date_of_birth: Optional[str] = None
    gender: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    blood_type: Optional[str] = None
    allergies: Optional[str] = None
    medical_history: Optional[str] = None


class Patient(PatientCreate):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class AppointmentCreate(BaseModel):
    patient_id: int
    doctor_name: str
    department: Optional[str] = None
    appointment_date: datetime
    reason: Optional[str] = None
    status: str = "scheduled"
    notes: Optional[str] = None


class AppointmentUpdate(BaseModel):
    doctor_name: Optional[str] = None
    department: Optional[str] = None
    appointment_date: Optional[datetime] = None
    reason: Optional[str] = None
    status: Optional[str] = None
    notes: Optional[str] = None


class Appointment(AppointmentCreate):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True


class VitalSignsCreate(BaseModel):
    patient_id: int
    heart_rate: Optional[float] = None
    systolic_bp: Optional[float] = None
    diastolic_bp: Optional[float] = None
    temperature: Optional[float] = None
    oxygen_saturation: Optional[float] = None
    weight: Optional[float] = None
    height: Optional[float] = None
    glucose_level: Optional[float] = None
    notes: Optional[str] = None


class VitalSigns(VitalSignsCreate):
    id: int
    recorded_at: datetime

    class Config:
        from_attributes = True


class HealthRiskAssessment(BaseModel):
    patient_id: int
    risk_level: str
    risk_factors: List[str]
    recommendations: List[str]
    bmi: Optional[float] = None
    bmi_category: Optional[str] = None
