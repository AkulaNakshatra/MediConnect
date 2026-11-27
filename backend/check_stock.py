
import sqlite3

conn = sqlite3.connect("instance/mediconnect.db")

orders = conn.execute(
    'SELECT id, order_status FROM "order"'
).fetchall()

stock = conn.execute(
    "SELECT name, stock FROM medicine WHERE name = ?",
    ("Demo Antacid",)
).fetchone()

print("ORDERS:", orders)
print("VITAMIN C STOCK:", stock)

conn.close()
