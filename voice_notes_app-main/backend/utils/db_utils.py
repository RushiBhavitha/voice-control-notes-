# utils/db_utils.py
import sqlite3
from pathlib import Path
from typing import List, Dict, Optional

DB_PATH = Path(__file__).parent.parent / "voice_notes.db"

def _connect():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def add_note(title: str, content: str) -> int:
    conn = _connect()
    cur = conn.cursor()
    cur.execute("INSERT INTO notes (title, content) VALUES (?, ?)", (title, content))
    conn.commit()
    nid = cur.lastrowid
    conn.close()
    return nid

def get_all_notes() -> List[Dict]:
    conn = _connect()
    cur = conn.cursor()
    cur.execute("SELECT id, title, content, created_at FROM notes ORDER BY created_at DESC")
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return rows

def get_note_by_id(note_id: int) -> Optional[Dict]:
    conn = _connect()
    cur = conn.cursor()
    cur.execute("SELECT id, title, content, created_at FROM notes WHERE id = ?", (note_id,))
    row = cur.fetchone()
    conn.close()
    return dict(row) if row else None

def search_notes(q: str) -> List[Dict]:
    conn = _connect()
    cur = conn.cursor()
    pattern = f"%{q}%"
    cur.execute("SELECT id, title, content, created_at FROM notes WHERE title LIKE ? OR content LIKE ? ORDER BY created_at DESC", (pattern, pattern))
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return rows

def update_note(note_id: int, title: str, content: str) -> bool:
    conn = _connect()
    cur = conn.cursor()
    cur.execute("UPDATE notes SET title = ?, content = ? WHERE id = ?", (title, content, note_id))
    conn.commit()
    changed = cur.rowcount > 0
    conn.close()
    return changed

def delete_note(note_id: int) -> bool:
    conn = _connect()
    cur = conn.cursor()
    cur.execute("DELETE FROM notes WHERE id = ?", (note_id,))
    conn.commit()
    changed = cur.rowcount > 0
    conn.close()
    return changed

# Reminders
def add_reminder(note_id: int, reminder_time: str) -> int:
    conn = _connect()
    cur = conn.cursor()
    cur.execute("INSERT INTO reminders (note_id, reminder_time) VALUES (?, ?)", (note_id, reminder_time))
    conn.commit()
    rid = cur.lastrowid
    conn.close()
    return rid

def get_all_reminders() -> List[Dict]:
    conn = _connect()
    cur = conn.cursor()
    cur.execute("SELECT r.id, r.note_id, r.reminder_time, r.created_at, n.title, n.content FROM reminders r LEFT JOIN notes n ON r.note_id = n.id ORDER BY r.reminder_time ASC")
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return rows

def delete_reminder(reminder_id: int) -> bool:
    conn = _connect()
    cur = conn.cursor()
    cur.execute("DELETE FROM reminders WHERE id = ?", (reminder_id,))
    conn.commit()
    changed = cur.rowcount > 0
    conn.close()
    return changed
