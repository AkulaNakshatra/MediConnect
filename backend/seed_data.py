
from database import db, Doctor, Medicine
from app import app

with app.app_context():

    # Add sample doctors
    if Doctor.query.count() == 0:
        doctors = [
            Doctor(
                name="Dr. Ananya Sharma",
                specialization="Cardiologist",
                experience=8,
                consultation_fee=500
            ),
            Doctor(
                name="Dr. Rahul Verma",
                specialization="Dermatologist",
                experience=6,
                consultation_fee=400
            ),
            Doctor(
                name="Dr. Priya Rao",
                specialization="General Physician",
                experience=10,
                consultation_fee=300
            )
        ]

        db.session.add_all(doctors)

    # Add additional doctors
    additional_doctors = [
        ("Dr. Priya Sharma", "Neurologist", 11, 800),
        ("Dr. Arjun Nair", "Pediatrician", 8, 500),
        ("Dr. Kavya Iyer", "General Physician", 7, 400),
        ("Dr. Vivek Rao", "Cardiologist", 10, 750),
        ("Dr. Sneha Reddy", "Dermatologist", 6, 550),
        ("Dr. Karan Patel", "Orthopedic", 13, 850),
        ("Dr. Divya Menon", "Gynecologist", 9, 650),
        ("Dr. Vikram Singh", "ENT Specialist", 11, 700),
        ("Dr. Neha Kapoor", "Ophthalmologist", 8, 600)
    ]

    for name, specialization, experience, fee in additional_doctors:
        existing = Doctor.query.filter_by(name=name).first()

        if not existing:
            db.session.add(Doctor(
                name=name,
                specialization=specialization,
                experience=experience,
                consultation_fee=fee
            ))

    # Add sample medicines
    additional_medicines = [
        ("Demo Paracetamol", "Pain Relief", "Sample catalogue entry", 30, 50, False),
        ("Demo Vitamin C", "Supplements", "Sample catalogue entry", 100, 40, False),
        ("Demo Allergy Medicine", "Allergy", "Sample catalogue entry", 80, 20, True),
        ("Demo Cough Syrup", "Cold and Cough", "Sample catalogue entry", 90, 30, False),
        ("Demo Antacid", "Digestive Health", "Sample catalogue entry", 60, 35, False),
        ("Demo ORS", "Hydration", "Sample catalogue entry", 25, 50, False),
        ("Demo Calcium Supplement", "Supplements", "Sample catalogue entry", 150, 25, False),
        ("Demo Bandages", "First Aid", "Sample catalogue entry", 40, 60, False),
        ("Demo Antiseptic Liquid", "First Aid", "Sample catalogue entry", 75, 30, False),
        ("Demo Thermometer", "Medical Devices", "Sample catalogue entry", 120, 15, False),
        ("Demo Nasal Spray", "Cold and Cough", "Sample catalogue entry", 110, 20, True),
        ("Demo Eye Drops", "Eye Care", "Sample catalogue entry", 85, 20, True),
        ("Demo Skin Cream", "Skin Care", "Sample catalogue entry", 95, 25, False)
    ]

    for name, category, description, price, stock, prescription in additional_medicines:
        existing = Medicine.query.filter_by(name=name).first()

        if not existing:
            db.session.add(Medicine(
                name=name,
                category=category,
                description=description,
                price=price,
                stock=stock,
                requires_prescription=prescription
            ))

    db.session.commit()

    print("Sample doctors and medicines added successfully!")
