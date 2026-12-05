import os
from flask import Flask, jsonify, request, session, send_from_directory, send_file
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename
import uuid
from datetime import datetime
import json
from supabase import create_client
from io import BytesIO

from database import db, User, Doctor, Appointment, Medicine, Order, Prescription, OrderItem, Payment

app = Flask(__name__, instance_relative_config=True)

from flask_cors import CORS


CORS(
    app,
    resources={
        r"/api/*": {
            "origins": [
                "https://medi-connect-frontend-gilt.vercel.app"
            ]
        }
    },
    supports_credentials=True
)


# Create database folder
if not os.environ.get("DATABASE_URL"):
    os.makedirs(app.instance_path, exist_ok=True)
# Prescription upload settings
app.config["MAX_CONTENT_LENGTH"] = 5 * 1024 * 1024
app.config["UPLOAD_FOLDER"] = os.path.join(app.instance_path, "prescriptions")

if not os.environ.get("DATABASE_URL"):
    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)

ALLOWED_EXTENSIONS = {"pdf", "jpg", "jpeg", "png"}
def allowed_file(filename):
    return (
        "." in filename
        and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS
    )

# Database configuration
database_url = os.environ.get("DATABASE_URL")

if database_url:
    if database_url.startswith("postgres://"):
        database_url = database_url.replace(
            "postgres://", "postgresql://", 1
        )
    app.config["SQLALCHEMY_DATABASE_URI"] = database_url
else:
    app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///mediconnect.db"

app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

app.secret_key = os.environ.get(
    "SECRET_KEY",
    "mediconnect-development-secret"
)
# Supabase Storage connection
supabase_url = os.environ.get("SUPABASE_URL")
supabase_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")

supabase = None

if supabase_url and supabase_key:
    supabase = create_client(supabase_url, supabase_key)

# Connect database to Flask
db.init_app(app)

# Create all database tables
with app.app_context():
    db.create_all()
    print("MediConnect database and tables created!")


@app.route("/")
def home():
    return jsonify({
        "message": "Welcome to MediConnect Backend!",
        "status": "Running successfully"
    })


@app.route("/api/test")
def test():
    return jsonify({
        "message": "Backend API is working!"
    })
# GET ALL ACTIVE DOCTORS
@app.route("/api/doctors", methods=["GET"])
def get_doctors():
    doctors = Doctor.query.filter_by(is_active=True).all()

    return jsonify([
        {
            "id": doctor.id,
            "name": doctor.name,
            "specialization": doctor.specialization,
            "experience": doctor.experience,
            "consultation_fee": doctor.consultation_fee
        }
        for doctor in doctors
    ])


# GET ALL ACTIVE MEDICINES
@app.route("/api/medicines", methods=["GET"])
def get_medicines():
    medicines = Medicine.query.filter_by(is_active=True).all()

    return jsonify([
        {
            "id": medicine.id,
            "name": medicine.name,
            "category": medicine.category,
            "description": medicine.description,
            "price": medicine.price,
            "stock": medicine.stock,
            "requires_prescription": medicine.requires_prescription
        }
        for medicine in medicines
    ])





@app.route("/api/signup", methods=["POST"])
def signup():

    data = request.get_json()

    name = data.get("name")
    email = data.get("email")
    password = data.get("password")
    phone = data.get("phone")

    # Check required fields
    if not name or not email or not password:
        return jsonify({"error": "All required fields must be filled"}), 400

    # Check password length
    if len(password) < 8:
        return jsonify({"error": "Password must contain at least 8 characters"}), 400

    # Check whether email already exists
    existing_user = User.query.filter_by(email=email).first()

    if existing_user:
        return jsonify({"error": "Email already registered"}), 409

    # Hash password
    hashed_password = generate_password_hash(password)

    # Create new patient account
    new_user = User(
        name=name,
        email=email,
        password_hash=hashed_password,
        phone=phone,
        role="patient"
    )

    db.session.add(new_user)
    db.session.commit()

    return jsonify({
        "message": "Registration successful!"
    }), 201


@app.route("/api/login", methods=["POST"])
def login():

    data = request.get_json()

    email = data.get("email")
    password = data.get("password")

    if not email or not password:
        return jsonify({"error": "Email and password are required"}), 400

    # Find user by email
    user = User.query.filter_by(email=email).first()

    if user and check_password_hash(user.password_hash, password):

        session["user_id"] = user.id

        return jsonify({
            "message": "Login successful!",
            "user": {
                "id": user.id,
                "name": user.name,
                "email": user.email,
                "role": user.role,
                "phone": user.phone
            }
        }), 200

    return jsonify({"error": "Invalid email or password"}), 401

@app.route("/api/logout", methods=["POST"])
def logout():

    session.clear()

    return jsonify({
        "message": "Logged out successfully"
    }), 200

# =====================================
# APPOINTMENT APIs
# =====================================

# BOOK AN APPOINTMENT
@app.route("/api/appointments", methods=["POST"])
def book_appointment():

    if "user_id" not in session:
        return jsonify({"error": "Please login first"}), 401

    data = request.get_json(silent=True) or {}

    doctor_id = data.get("doctor_id") or data.get("doctor")
    appointment_date = data.get("date") or data.get("appointment_date")
    appointment_time = data.get("time") or data.get("appointment_time")
    reason = data.get("reason", "")

    if not doctor_id or not appointment_date or not appointment_time:
        return jsonify({
            "error": "Doctor, date and time are required"
        }), 400

    try:
        doctor_id = int(doctor_id)
    except (ValueError, TypeError):
        return jsonify({"error": "Invalid doctor selected"}), 400

    doctor = Doctor.query.filter_by(
        id=doctor_id,
        is_active=True
    ).first()

    if not doctor:
        return jsonify({"error": "Doctor not found"}), 404

    new_appointment = Appointment(
        user_id=session["user_id"],
        doctor_id=doctor_id,
        appointment_date=appointment_date,
        appointment_time=appointment_time,
        reason=reason,
        status="Pending"
    )

    db.session.add(new_appointment)
    db.session.commit()

    return jsonify({
        "message": "Appointment booked successfully!",
        "appointment_id": new_appointment.id
    }), 201


# VIEW LOGGED-IN PATIENT APPOINTMENTS

@app.route("/api/appointments", methods=["GET"])
def get_appointments():

    if "user_id" not in session:
        return jsonify({"error": "Please login first"}), 401

    user = db.session.get(User, session["user_id"])

    if not user:
        return jsonify({"error": "User not found"}), 404

    # Admin can view all appointments
    if user.role == "admin":
        appointments = Appointment.query.order_by(
            Appointment.id.desc()
        ).all()

    # Patient can view only their own appointments
    else:
        appointments = Appointment.query.filter_by(
            user_id=user.id
        ).order_by(Appointment.id.desc()).all()

    result = []

    for appointment in appointments:
        doctor = db.session.get(Doctor, appointment.doctor_id)
        patient = db.session.get(User, appointment.user_id)

        result.append({
            "id": appointment.id,
            "patient": patient.name if patient else "Unknown",
            "doctor_id": appointment.doctor_id,
            "doctor": doctor.name if doctor else "Doctor unavailable",
            "specialization": doctor.specialization if doctor else "",
            "date": appointment.appointment_date,
            "time": appointment.appointment_time,
            "reason": appointment.reason,
            "status": appointment.status
        })

    return jsonify(result), 200

@app.route("/api/appointments/<int:appointment_id>/status", methods=["PUT"])
def update_appointment_status(appointment_id):

    if "user_id" not in session:
        return jsonify({"error": "Please login first"}), 401

    user = db.session.get(User, session["user_id"])

    if not user or user.role != "admin":
        return jsonify({"error": "Admin access required"}), 403



    data = request.get_json(silent=True) or {}
    new_status = data.get("status")

    allowed_statuses = ["Pending", "Confirmed", "Completed", "Cancelled"]

    if new_status not in allowed_statuses:
        return jsonify({"error": "Invalid appointment status"}), 400

    appointment = db.session.get(Appointment, appointment_id)

    if not appointment:
        return jsonify({"error": "Appointment not found"}), 404

    appointment.status = new_status
    db.session.commit()

    return jsonify({
        "message": "Appointment status updated successfully",
        "status": appointment.status
    }), 200
@app.route("/api/prescriptions", methods=["POST"])
def upload_prescription():
    if "user_id" not in session:
        return jsonify({"error": "Please login first"}), 401

    if "prescription" not in request.files:
        return jsonify({"error": "Please choose a file"}), 400

    file = request.files["prescription"]

    if file.filename == "":
        return jsonify({"error": "No file selected"}), 400

    if not allowed_file(file.filename):
        return jsonify({"error": "Only PDF, JPG, JPEG and PNG files are allowed"}), 400

    if not supabase:
        return jsonify({"error": "Storage is not configured"}), 500

    original_filename = secure_filename(file.filename)
    extension = original_filename.rsplit(".", 1)[1].lower()
    stored_filename = f"{uuid.uuid4().hex}.{extension}"

    supabase.storage.from_("prescriptions").upload(
        path=stored_filename,
        file=file.read(),
        file_options={"content-type": file.mimetype}
    )

    prescription = Prescription(
        user_id=session["user_id"],
        file_name=original_filename,
        stored_filename=stored_filename,
        status="Pending Review"
    )

    db.session.add(prescription)
    db.session.commit()

    return jsonify({
        "message": "Prescription uploaded successfully",
        "status": prescription.status
    }), 201
@app.route("/api/prescriptions", methods=["GET"])
def get_prescriptions():
    if "user_id" not in session:
        return jsonify({"error": "Please login first"}), 401

    user = db.session.get(User, session["user_id"])

    if not user or user.role != "admin":
        return jsonify({"error": "Admin access required"}), 403

    prescriptions = Prescription.query.order_by(
        Prescription.uploaded_at.desc()
    ).all()

    result = []

    for prescription in prescriptions:
        patient = db.session.get(User, prescription.user_id)

        result.append({
            "id": prescription.id,
            "patient": patient.name if patient else "Unknown",
            "file_name": prescription.file_name,
            "status": prescription.status,
            "review_notes": prescription.review_notes,
            "uploaded_at": prescription.uploaded_at.strftime("%Y-%m-%d %H:%M")
        })

    return jsonify(result), 200

@app.route("/api/prescriptions/<int:prescription_id>/review", methods=["PUT"])
def review_prescription(prescription_id):
    if "user_id" not in session:
        return jsonify({"error": "Please login first"}), 401

    user = db.session.get(User, session["user_id"])

    if not user or user.role != "admin":
        return jsonify({"error": "Admin access required"}), 403

    prescription = db.session.get(Prescription, prescription_id)

    if not prescription:
        return jsonify({"error": "Prescription not found"}), 404

    data = request.get_json(silent=True) or {}
    status = data.get("status")
    notes = data.get("review_notes", "")
    selected_medicines = data.get("prescribed_medicines", [])

    if status not in ["Approved", "Rejected"]:
        return jsonify({"error": "Invalid review status"}), 400

    if not isinstance(selected_medicines, list):
        return jsonify({"error": "Invalid medicine list"}), 400

    verified_medicines = []

    if status == "Approved":
        if not selected_medicines:
            return jsonify({
                "error": "Select at least one prescribed medicine."
            }), 400

        for name in selected_medicines:
            if not isinstance(name, str):
                return jsonify({"error": "Invalid medicine name"}), 400

            medicine = Medicine.query.filter(
                db.func.lower(Medicine.name) == name.strip().lower(),
                Medicine.is_active.is_(True)
            ).first()

            if not medicine:
                return jsonify({
                    "error": f"Medicine not found: {name}"
                }), 400

            if medicine.name not in verified_medicines:
                verified_medicines.append(medicine.name)

    try:
        prescription.status = status
        prescription.review_notes = notes
        prescription.prescribed_medicines = json.dumps(
            verified_medicines
        )
        prescription.reviewed_by = user.id
        prescription.reviewed_at = datetime.utcnow()

        db.session.commit()

        return jsonify({
            "message": "Prescription reviewed successfully",
            "status": prescription.status,
            "prescribed_medicines": verified_medicines
        }), 200

    except Exception:
        db.session.rollback()
        app.logger.exception("Prescription review failed")
        return jsonify({"error": "Unable to review prescription"}), 500

@app.route("/api/prescriptions/<int:prescription_id>/file", methods=["GET"])
def view_prescription_file(prescription_id):
    if "user_id" not in session:
        return jsonify({"error": "Please login first"}), 401

    user = db.session.get(User, session["user_id"])

    if not user or user.role != "admin":
        return jsonify({"error": "Admin access required"}), 403

    prescription = db.session.get(Prescription, prescription_id)

    if not prescription:
        return jsonify({"error": "Prescription not found"}), 404

    if not supabase:
        return jsonify({"error": "Storage is not configured"}), 500

    try:
        file_data = supabase.storage.from_("prescriptions").download(
            prescription.stored_filename
        )

        filename = prescription.stored_filename.lower()

        if filename.endswith(".pdf"):
            mimetype = "application/pdf"
        elif filename.endswith((".jpg", ".jpeg")):
            mimetype = "image/jpeg"
        else:
            mimetype = "image/png"

        return send_file(
            BytesIO(file_data),
            mimetype=mimetype,
            download_name=prescription.file_name,
            as_attachment=False
        )

    except Exception:
        return jsonify({"error": "Unable to retrieve prescription file"}), 500
@app.route("/api/my-prescriptions", methods=["GET"])
def get_my_prescriptions():
    if "user_id" not in session:
        return jsonify({"error": "Please login first"}), 401

    prescriptions = Prescription.query.filter_by(
        user_id=session["user_id"]
    ).order_by(Prescription.uploaded_at.desc()).all()

    result = []

    for p in prescriptions:
        result.append({
            "id": p.id,
            "file_name": p.file_name,
            "status": p.status,
            "review_notes": p.review_notes,
            "uploaded_at": p.uploaded_at.strftime("%Y-%m-%d %H:%M")
        })

    return jsonify(result), 200
@app.route("/api/admin/medicines", methods=["GET"])
def admin_get_medicines():
    if "user_id" not in session:
        return jsonify({"error": "Please login first"}), 401

    user = User.query.get(session["user_id"])

    if not user or user.role != "admin":
        return jsonify({"error": "Admin access required"}), 403

    medicines = Medicine.query.order_by(Medicine.id.desc()).all()

    return jsonify([
        {
            "id": m.id,
            "name": m.name,
            "category": m.category,
            "description": m.description,
            "price": m.price,
            "stock": m.stock,
            "requires_prescription": m.requires_prescription,
            "is_active": m.is_active
        }
        for m in medicines
    ]), 200
@app.route("/api/admin/medicines", methods=["POST"])
def admin_add_medicine():
    if "user_id" not in session:
        return jsonify({"error": "Please login first"}), 401

    user = User.query.get(session["user_id"])

    if not user or user.role != "admin":
        return jsonify({"error": "Admin access required"}), 403

    data = request.get_json()

    try:
        name = data.get("name", "").strip()
        category = data.get("category", "").strip()
        description = data.get("description", "").strip()
        price = float(data.get("price"))
        stock = int(data.get("stock"))
        requires_prescription = data.get("requires_prescription", False)

        if not name or price <= 0 or stock < 0:
            return jsonify({"error": "Enter valid medicine details."}), 400

        if not isinstance(requires_prescription, bool):
            return jsonify({"error": "Invalid prescription requirement."}), 400

    except (ValueError, TypeError, AttributeError):
        return jsonify({"error": "Please enter valid medicine details."}), 400

    medicine = Medicine(
        name=name,
        category=category,
        description=description,
        price=price,
        stock=stock,
        requires_prescription=requires_prescription,
        is_active=True
    )

    db.session.add(medicine)
    db.session.commit()

    return jsonify({
        "message": "Medicine added successfully!",
        "id": medicine.id
    }), 201
@app.route("/api/admin/medicines/<int:medicine_id>", methods=["PUT"])
def admin_update_medicine(medicine_id):
    if "user_id" not in session:
        return jsonify({"error": "Please login first"}), 401

    user = User.query.get(session["user_id"])

    if not user or user.role != "admin":
        return jsonify({"error": "Admin access required"}), 403

    medicine = Medicine.query.get_or_404(medicine_id)
    data = request.get_json()

    try:
        name = data.get("name", "").strip()
        price = float(data.get("price"))
        stock = int(data.get("stock"))

        if not name or price <= 0 or stock < 0:
            return jsonify({"error": "Enter valid medicine details."}), 400

        medicine.name = name
        medicine.category = data.get("category", "").strip()
        medicine.description = data.get("description", "").strip()
        medicine.price = price
        medicine.stock = stock
        medicine.requires_prescription = data.get(
            "requires_prescription", False
        )

        if not isinstance(medicine.requires_prescription, bool):
            return jsonify({"error": "Invalid prescription requirement."}), 400

        db.session.commit()

        return jsonify({"message": "Medicine updated successfully!"}), 200

    except (ValueError, TypeError, AttributeError):
        db.session.rollback()
        return jsonify({"error": "Please enter valid medicine details."}), 400
@app.route("/api/admin/medicines/<int:medicine_id>/toggle", methods=["PUT"])
def toggle_medicine(medicine_id):
    if "user_id" not in session:
        return jsonify({"error": "Please login first"}), 401

    user = User.query.get(session["user_id"])

    if not user or user.role != "admin":
        return jsonify({"error": "Admin access required"}), 403

    medicine = Medicine.query.get_or_404(medicine_id)

    medicine.is_active = not medicine.is_active
    db.session.commit()

    return jsonify({
        "message": "Medicine status updated successfully!",
        "is_active": medicine.is_active
    }), 200    
@app.route("/api/orders", methods=["POST"])
def place_order():
    if "user_id" not in session:
        return jsonify({"error": "Please login first"}), 401

    user = db.session.get(User, session["user_id"])

    if not user:
        return jsonify({"error": "User not found"}), 404

    data = request.get_json(silent=True) or {}
    items = data.get("items", [])

    if not isinstance(items, list) or not items:
        return jsonify({"error": "Cart is empty"}), 400

        

    payment_method = data.get("payment")
    payment_methods = {
        "UPI (demo)": "UPI",
        "Cash on Delivery (demo)": "Cash on Delivery"
    }

    payment_method = payment_methods.get(payment_method)

    if not payment_method:
        return jsonify({"error": "Invalid payment method"}), 400
    # Validate delivery details
    recipient = data.get("recipient", "").strip()
    phone = data.get("phone", "").strip()
    address = data.get("address", "").strip()
    landmark = data.get("landmark", "").strip()
    city = data.get("city", "").strip()
    pin = data.get("pin", "").strip()

    if not all([recipient, phone, address, city, pin]):
        return jsonify({"error": "Complete delivery details are required"}), 400

    if not phone.isdigit() or len(phone) != 10:
        return jsonify({"error": "Enter a valid 10-digit phone number"}), 400

    if not pin.isdigit() or len(pin) != 6:
        return jsonify({"error": "Enter a valid 6-digit PIN code"}), 400

    # Combine delivery address details
    delivery_address = f"{recipient}, {address}"
    if landmark:
        delivery_address += f", {landmark}"

    # Combine duplicate medicine IDs and validate quantities
    quantities = {}

    try:
        for item in items:
            medicine_id = int(item.get("id"))
            quantity = int(item.get("quantity", 1))

            if quantity <= 0:
                return jsonify({"error": "Invalid quantity"}), 400

            quantities[medicine_id] = (
                quantities.get(medicine_id, 0) + quantity
            )

    except (ValueError, TypeError, AttributeError):
        return jsonify({"error": "Invalid cart items"}), 400

    try:
        total = 0
        order_items = []

        # Validate medicines and calculate prices from database
        for medicine_id, quantity in quantities.items():
            medicine = db.session.get(Medicine, medicine_id)

            if not medicine or not medicine.is_active:
                raise ValueError("A selected medicine is unavailable.")

            if medicine.stock < quantity:
                raise ValueError(
                    f"Insufficient stock for {medicine.name}."
                )

            # Prescription approval check
            if medicine.requires_prescription:
                approved_prescriptions = Prescription.query.filter_by(
                    user_id=user.id,
                    status="Approved"
                ).all()

                medicine_allowed = False

                for prescription in approved_prescriptions:
                    prescribed = json.loads(
                        prescription.prescribed_medicines or "[]"
                    )

                    if any(
                        name.strip().lower() == medicine.name.strip().lower()
                        for name in prescribed
                    ):
                        medicine_allowed = True
                        break

                if not medicine_allowed:
                    raise ValueError(
                        f"{medicine.name} is not included in your approved prescription."
                    )           

            price = medicine.price
            total += price * quantity

            order_items.append((medicine, quantity, price))

        # Create order
        new_order = Order(
            user_id=user.id,
            delivery_address=delivery_address,
            phone=phone,
            city=city,
            pincode=pin,
            total_amount=total,
            payment_method=payment_method,
            payment_status="Pending",
            order_status="Placed"
        )

        db.session.add(new_order)
        db.session.flush()

        # Reduce stock and create order items
        for medicine, quantity, price in order_items:

            updated = Medicine.query.filter(
                Medicine.id == medicine.id,
                Medicine.stock >= quantity,
                Medicine.is_active.is_(True)
            ).update(
                {Medicine.stock: Medicine.stock - quantity},
                synchronize_session=False
            )

            if updated != 1:
                raise ValueError(
                    f"Stock changed for {medicine.name}. Please try again."
                )

            order_item = OrderItem(
                order_id=new_order.id,
                medicine_id=medicine.id,
                quantity=quantity,
                price=price
            )

            db.session.add(order_item)

        # Create demo payment record
        payment = Payment(
            order_id=new_order.id,
            payment_method=payment_method,
            amount=total,
            payment_status="Pending"
        )

        db.session.add(payment)
        db.session.commit()

        return jsonify({
            "message": "Order placed successfully!",
            "order_id": new_order.id,
            "total": total,
            "payment_status": "Pending",
            "order_status": "Placed"
        }), 201

    except ValueError as error:
        db.session.rollback()
        return jsonify({"error": str(error)}), 400

    except Exception:
        db.session.rollback()
        app.logger.exception("Order placement failed")
        return jsonify({"error": "Unable to place order"}), 500


@app.route("/api/orders", methods=["GET"])
def get_orders():
    if "user_id" not in session:
        return jsonify({"error": "Please login first"}), 401

    user = db.session.get(User, session["user_id"])

    if not user:
        return jsonify({"error": "User not found"}), 404

    if user.role == "admin":
        orders = Order.query.order_by(Order.created_at.desc()).all()
    else:
        orders = Order.query.filter_by(
            user_id=user.id
        ).order_by(Order.created_at.desc()).all()

    result = []

    for order in orders:
        items = OrderItem.query.filter_by(
            order_id=order.id
        ).all()

        order_items = []

        for item in items:
            medicine = db.session.get(Medicine, item.medicine_id)

            order_items.append({
                "name": medicine.name if medicine else "Unavailable",
                "quantity": item.quantity,
                "price": item.price
            })

        result.append({
            "id": order.id,
            "date": order.created_at.isoformat() if order.created_at else None,
            "total": order.total_amount,
            "payment": order.payment_method,
            "payment_status": order.payment_status,
            "status": order.order_status,
            "address": order.delivery_address,
            "phone": order.phone,
            "city": order.city,
            "pin": order.pincode,
            "items": order_items
        })

    return jsonify(result), 200


@app.route("/api/orders/<int:order_id>/status", methods=["PUT"])
def update_order_status(order_id):
    if "user_id" not in session:
        return jsonify({"error": "Please login first"}), 401

    user = db.session.get(User, session["user_id"])

    if not user or user.role != "admin":
        return jsonify({"error": "Admin access required"}), 403

    order = db.session.get(Order, order_id)

    if not order:
        return jsonify({"error": "Order not found"}), 404

    data = request.get_json(silent=True) or {}
    status = data.get("status")

    allowed_statuses = [
        "Placed", "Confirmed", "Packed",
        "Shipped", "Delivered", "Cancelled"
    ]

    if status not in allowed_statuses:
        return jsonify({"error": "Invalid order status"}), 400

    # Prevent duplicate stock restoration
    if order.order_status == "Cancelled":
        return jsonify({"error": "This order is already cancelled."}), 400

    # Do not allow cancelled orders to be reopened
    if order.order_status in ["Delivered", "Cancelled"]:
        return jsonify({"error": "This order cannot be changed."}), 400

    try:
        # Restore stock only when cancelling
        if status == "Cancelled":
            order_items = OrderItem.query.filter_by(
                order_id=order.id
            ).all()

            for item in order_items:
                medicine = db.session.get(Medicine, item.medicine_id)

                if medicine:
                    medicine.stock += item.quantity

        order.order_status = status
        db.session.commit()

        return jsonify({
            "message": "Order status updated successfully",
            "order_id": order.id,
            "status": order.order_status
        }), 200

    except Exception:
        db.session.rollback()
        app.logger.exception("Order status update failed")
        return jsonify({"error": "Unable to update order status"}), 500



if __name__ == "__main__":
    app.run(debug=True)
    