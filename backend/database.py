
from flask_sqlalchemy import SQLAlchemy
from datetime import datetime

db = SQLAlchemy()


# 1. USERS
class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    phone = db.Column(db.String(15))
    role = db.Column(db.String(20), default="patient")


# 2. DOCTORS
class Doctor(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    specialization = db.Column(db.String(100))
    experience = db.Column(db.Integer)
    consultation_fee = db.Column(db.Float)
    is_active = db.Column(db.Boolean, default=True)


# 3. APPOINTMENTS
class Appointment(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"))
    doctor_id = db.Column(db.Integer, db.ForeignKey("doctor.id"))
    appointment_date = db.Column(db.String(20))
    appointment_time = db.Column(db.String(20))
    reason = db.Column(db.String(255))
    status = db.Column(db.String(30), default="Pending")
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


# 4. MEDICINES
class Medicine(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    category = db.Column(db.String(100))
    description = db.Column(db.String(255))
    price = db.Column(db.Float, nullable=False)
    stock = db.Column(db.Integer, default=0)
    requires_prescription = db.Column(db.Boolean, default=False)
    is_active = db.Column(db.Boolean, default=True)


# 5. ORDERS
class Order(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"))
    delivery_address = db.Column(db.String(255))
    phone = db.Column(db.String(15))
    city = db.Column(db.String(100))
    pincode = db.Column(db.String(10))
    total_amount = db.Column(db.Float)
    payment_method = db.Column(db.String(30))
    payment_status = db.Column(db.String(30), default="Pending")
    order_status = db.Column(db.String(30), default="Placed")
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


# 6. PRESCRIPTIONS
class Prescription(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"))
    file_name = db.Column(db.String(255))
    stored_filename = db.Column(db.String(255))
    status = db.Column(db.String(30), default="Pending Review")
    review_notes = db.Column(db.String(500))
    prescribed_medicines = db.Column(db.Text, nullable=True)
    reviewed_by = db.Column(db.Integer, db.ForeignKey("user.id"))
    uploaded_at = db.Column(db.DateTime, default=datetime.utcnow)
    reviewed_at = db.Column(db.DateTime)


# 7. ORDER ITEMS
class OrderItem(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey("order.id"), nullable=False)
    medicine_id = db.Column(db.Integer, db.ForeignKey("medicine.id"), nullable=False)
    quantity = db.Column(db.Integer, nullable=False, default=1)
    price = db.Column(db.Float, nullable=False)


# 8. PAYMENTS
class Payment(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey("order.id"), nullable=False)
    payment_method = db.Column(db.String(30), nullable=False)
    amount = db.Column(db.Float, nullable=False)
    payment_status = db.Column(db.String(30), default="Pending")
    transaction_reference = db.Column(db.String(100))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
