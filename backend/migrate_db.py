
import sqlite3
import os

DB_PATH = os.path.join(
    os.path.dirname(__file__),
    "instance",
    "mediconnect.db"
)

connection = sqlite3.connect(DB_PATH)
cursor = connection.cursor()

# Add missing columns without deleting existing data
changes = {
    "doctor": [
        ("is_active", "BOOLEAN DEFAULT 1")
    ],
    "appointment": [
        ("created_at", "DATETIME")
    ],
    "medicine": [
        ("requires_prescription", "BOOLEAN DEFAULT 0"),
        ("is_active", "BOOLEAN DEFAULT 1")
    ],
    "order": [
        ("phone", "VARCHAR(15)"),
        ("city", "VARCHAR(100)"),
        ("pincode", "VARCHAR(10)"),
        ("payment_method", "VARCHAR(30)")
    ],
    "prescription": [
        ("stored_filename", "VARCHAR(255)"),
        ("review_notes", "VARCHAR(500)"),
        ("prescribed_medicines", "TEXT"),
        ("reviewed_by", "INTEGER REFERENCES user(id)"),
        ("reviewed_at", "DATETIME")
    ]
}

for table, columns in changes.items():
    existing = [
        row[1] for row in
        cursor.execute(f'PRAGMA table_info("{table}")').fetchall()
    ]

    for column, definition in columns:
        if column not in existing:
            cursor.execute(
                f'ALTER TABLE "{table}" ADD COLUMN "{column}" {definition}'
            )
            print(f"Added {table}.{column}")

# Create order items table
cursor.execute("""
CREATE TABLE IF NOT EXISTS order_item (
    id INTEGER PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES "order"(id),
    medicine_id INTEGER NOT NULL REFERENCES medicine(id),
    quantity INTEGER NOT NULL DEFAULT 1,
    price FLOAT NOT NULL
)
""")

# Create payments table
cursor.execute("""
CREATE TABLE IF NOT EXISTS payment (
    id INTEGER PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES "order"(id),
    payment_method VARCHAR(30) NOT NULL,
    amount FLOAT NOT NULL,
    payment_status VARCHAR(30) DEFAULT 'Pending',
    transaction_reference VARCHAR(100),
    created_at DATETIME
)
""")

connection.commit()
connection.close()

print("Database migration completed successfully!")
