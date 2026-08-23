import os
import sqlite3

db_path = os.path.join(os.path.dirname(__file__), "..", "policylens.db")
db_path = os.path.abspath(db_path)

if os.path.exists(db_path):
    conn = sqlite3.connect(db_path)
    cur = conn.cursor()
    cur.execute("PRAGMA table_info(comment_analyses)")
    cols = [r[1] for r in cur.fetchall()]
    print("Columns in comment_analyses:", cols)
    if "english_translation" in cols:
        print("SUCCESS: english_translation column is present.")
    conn.close()
