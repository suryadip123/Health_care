from sqlalchemy import Column, Integer, String, Float, DateTime, Text, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime
from database import Base


class Patient(Base):
    __tablename__ = "patients"

    id = Column(Integer, primary_key=True, index=True)
    first_name = Column(String(100), nullable=False)
    last_name = Column(String(100), nullable=False)
    date_of_birth = Column(String(10), nullable=False)
    gender = Column(String(20))
    email = Column(String(200), unique=True, index=True)
    phone = Column(String(20))
    address = Column(Text)
    blood_type = Column(String(10))
    allergies = Column(Text)
    medical_history = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    appointments = relationship("Appointment", back_populates="patient", cascade="all, delete")
    vitals = relationship("VitalSigns", back_populates="patient", cascade="all, delete")


class Appointment(Base):
    __tablename__ = "appointments"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False)
    doctor_name = Column(String(200), nullable=False)
    department = Column(String(100))
    appointment_date = Column(DateTime, nullable=False)
    reason = Column(Text)
    status = Column(String(20), default="scheduled")
    notes = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)

    patient = relationship("Patient", back_populates="appointments")


class VitalSigns(Base):
    __tablename__ = "vital_signs"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False)
    recorded_at = Column(DateTime, default=datetime.utcnow)
    heart_rate = Column(Float)        # bpm
    systolic_bp = Column(Float)       # mmHg
    diastolic_bp = Column(Float)      # mmHg
    temperature = Column(Float)       # Celsius
    oxygen_saturation = Column(Float) # %
    weight = Column(Float)            # kg
    height = Column(Float)            # cm
    glucose_level = Column(Float)     # mg/dL
    notes = Column(Text)

    patient = relationship("Patient", back_populates="vitals")
