# create_db.py
import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).parent / "voice_notes.db"

def create_db():
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cur.execute("""
    CREATE TABLE IF NOT EXISTS notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    """)
    cur.execute("""
    CREATE TABLE IF NOT EXISTS reminders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        note_id INTEGER,
        reminder_time TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(note_id) REFERENCES notes(id) ON DELETE CASCADE
    );
    """)
    # optional sample note
    cur.execute("INSERT INTO notes (title, content) VALUES (?, ?)", ("Sample Note", "This is a sample note."))
    conn.commit()
    conn.close()
    print("✅ voice_notes.db created at:", DB_PATH)

if __name__ == "__main__":
    create_db()
