# app.py
from flask import Flask, jsonify, request
from flask_cors import CORS
import utils.db_utils as db

app = Flask(__name__)
CORS(app)

# Health
@app.route("/")
def index():
    return jsonify({"message": "Voice Notes API running"}), 200

# Notes endpoints
@app.route("/notes", methods=["GET"])
def get_notes():
    q = request.args.get("q", "")
    if q:
        notes = db.search_notes(q)
    else:
        notes = db.get_all_notes()
    return jsonify(notes), 200

@app.route("/notes/<int:note_id>", methods=["GET"])
def get_note(note_id):
    note = db.get_note_by_id(note_id)
    if not note:
        return jsonify({"message":"Not found"}), 404
    return jsonify(note), 200

@app.route("/notes", methods=["POST"])
def create_note():
    data = request.get_json() or {}
    title = data.get("title", "").strip()
    content = data.get("content", "").strip()
    if not title or not content:
        return jsonify({"message":"Title and content required"}), 400
    nid = db.add_note(title, content)
    note = db.get_note_by_id(nid)
    return jsonify(note), 201

@app.route("/notes/<int:note_id>", methods=["PUT"])
def update_note(note_id):
    data = request.get_json() or {}
    title = data.get("title", "").strip()
    content = data.get("content", "").strip()
    if not title or not content:
        return jsonify({"message":"Title and content required"}), 400
    ok = db.update_note(note_id, title, content)
    if not ok:
        return jsonify({"message":"Not found"}), 404
    note = db.get_note_by_id(note_id)
    return jsonify(note), 200

@app.route("/notes/<int:note_id>", methods=["DELETE"])
def delete_note(note_id):
    ok = db.delete_note(note_id)
    if not ok:
        return jsonify({"message":"Not found"}), 404
    return jsonify({"message":"Deleted"}), 200

# Reminders
@app.route("/reminders", methods=["GET"])
def get_reminders():
    reminders = db.get_all_reminders()
    return jsonify(reminders), 200

@app.route("/reminders", methods=["POST"])
def create_reminder():
    data = request.get_json() or {}
    note_id = data.get("note_id")
    reminder_time = data.get("reminder_time")  # expected ISO string or epoch ms; we pass ISO
    if not reminder_time:
        return jsonify({"message":"reminder_time required"}), 400
    # Optional: validate note id existence
    if note_id:
        note = db.get_note_by_id(int(note_id))
        if not note:
            return jsonify({"message":"note_id not found"}), 400
        rid = db.add_reminder(int(note_id), reminder_time)
    else:
        # allow reminders without note
        rid = db.add_reminder(None, reminder_time)
    reminder = {"id": rid, "note_id": note_id, "reminder_time": reminder_time}
    return jsonify(reminder), 201

@app.route("/reminders/<int:rid>", methods=["DELETE"])
def delete_reminder(rid):
    ok = db.delete_reminder(rid)
    if not ok:
        return jsonify({"message":"Not found"}), 404
    return jsonify({"message":"Deleted"}), 200

if __name__ == "__main__":
    # ensure DB exists by importing create_db if needed. (You should run create_db.py once)
    print("Starting Voice Notes backend on http://localhost:5000")
    app.run(host="0.0.0.0", port=5000, debug=True)
