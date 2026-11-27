
from app import app
from database import db, User

admin_emails = [
    "akshita.cs25@bmsce.ac.in",
    "akulanakshatra.cs25@bmsce.ac.in",
    "akshataudagi.cs25@bmsce.ac.in",
    "vedhasree.cs25@bmsce.ac.in"
]

with app.app_context():

    for email in admin_emails:

        user = User.query.filter_by(email=email).first()

        if user:
            user.role = "admin"
            print(email, "-> Admin access granted")
        else:
            print(email, "-> User not found. Sign up first.")

    db.session.commit()

    print("Admin role update completed!")
