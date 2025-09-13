// app.js - frontend logic
const API = "http://localhost:5000";
let recognition = null;
let finalTranscript = "";

const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const clearBtn = document.getElementById("clearBtn");
const transcriptEl = document.getElementById("transcript");
const statusEl = document.getElementById("status");
const titleEl = document.getElementById("noteTitle");
const notesList = document.getElementById("notesList");
const noteSelect = document.getElementById("noteSelect");
const reminderTime = document.getElementById("reminderTime");
const setReminderBtn = document.getElementById("setReminderBtn");
const remindersList = document.getElementById("remindersList");
const alarmSound = document.getElementById("alarmSound");

// Initialize recognition
function initRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    statusEl.innerText = "SpeechRecognition not supported — use Chrome.";
    startBtn.disabled = true;
    return;
  }
  recognition = new SpeechRecognition();
  recognition.lang = 'en-US';
  recognition.interimResults = true;
  recognition.continuous = true;

  recognition.onstart = () => { statusEl.innerText = "Listening..."; };
  recognition.onerror = (e) => { statusEl.innerText = "Error: " + e.error; };
  recognition.onend = () => { statusEl.innerText = "Stopped listening."; startBtn.disabled = false; stopBtn.disabled = true; };

  recognition.onresult = (event) => {
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; ++i) {
      if (event.results[i].isFinal) {
        finalTranscript += event.results[i][0].transcript + " ";
      } else {
        interim += event.results[i][0].transcript;
      }
    }
    transcriptEl.value = finalTranscript + interim;
  };
}

// Buttons behaviors
startBtn.onclick = () => {
  if (!recognition) initRecognition();
  finalTranscript = "";
  transcriptEl.value = "";
  recognition.start();
  startBtn.disabled = true;
  stopBtn.disabled = false;
};

stopBtn.onclick = async () => {
  if (recognition) recognition.stop();
  // Save note to backend
  const content = transcriptEl.value.trim();
  let title = titleEl.value.trim();
  if (!content) {
    statusEl.innerText = "Nothing to save.";
    return;
  }
  if (!title) {
    // auto-generate title from first 5 words
    const words = content.split(/\s+/).slice(0, 6).join(" ");
    title = words.length ? words : "Untitled";
  }
  try {
    const res = await fetch(API + "/notes", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({title, content})
    });
    if (res.ok) {
      statusEl.innerText = "Note saved.";
      titleEl.value = "";
      finalTranscript = "";
      transcriptEl.value = "";
      loadNotes();
    } else {
      const err = await res.json();
      statusEl.innerText = "Save failed: " + JSON.stringify(err);
    }
  } catch (e) {
    statusEl.innerText = "Network error saving note.";
    console.error(e);
  }
};

clearBtn.onclick = () => {
  finalTranscript = "";
  transcriptEl.value = "";
  titleEl.value = "";
  statusEl.innerText = "Cleared.";
};

// Load notes
async function loadNotes() {
  notesList.innerHTML = "Loading...";
  noteSelect.innerHTML = '<option value="">--choose note--</option>';
  try {
    const res = await fetch(API + "/notes");
    const notes = await res.json();
    if (!Array.isArray(notes)) { notesList.innerText = "No notes."; return; }
    notesList.innerHTML = "";
    notes.forEach(n => {
      const div = document.createElement("div");
      div.className = "note-card";
      div.innerHTML = `<strong>${escapeHtml(n.title)}</strong> <div class="small">${n.created_at}</div>
        <p>${escapeHtml(n.content)}</p>
        <div class="note-actions">
          <button onclick="deleteNote(${n.id})">Delete</button>
          <button onclick="editNote(${n.id})">Edit</button>
          <button onclick="copyNote(${n.id})">Copy</button>
        </div>`;
      notesList.appendChild(div);
      const opt = document.createElement("option");
      opt.value = n.id;
      opt.innerText = `${n.id} - ${n.title}`;
      noteSelect.appendChild(opt);
    });
  } catch (e) {
    notesList.innerText = "Could not load notes.";
    console.error(e);
  }
}

async function deleteNote(id) {
  if (!confirm("Delete note " + id + "?")) return;
  try {
    const res = await fetch(API + "/notes/" + id, { method: "DELETE" });
    if (res.ok) {
      loadNotes();
      loadReminders();
    } else {
      alert("Delete failed");
    }
  } catch (e) { alert("Network error"); }
}

async function editNote(id) {
  try {
    const res = await fetch(API + "/notes/" + id);
    if (!res.ok) return alert("Could not fetch note");
    const n = await res.json();
    titleEl.value = n.title;
    transcriptEl.value = n.content;
    statusEl.innerText = "Loaded note for edit. Modify and press Stop & Save to overwrite (it will create new note).";
  } catch (e) { console.error(e); }
}

function copyNote(id) {
  fetch(API + "/notes/" + id).then(r => r.json()).then(n => {
    navigator.clipboard.writeText(n.content).then(() => alert("Copied to clipboard"));
  });
}

// Reminders
setReminderBtn.onclick = async () => {
  const nid = noteSelect.value;
  const dt = reminderTime.value;
  if (!dt) { alert("Choose a date/time"); return; }
  const iso = new Date(dt).toISOString();
  try {
    const res = await fetch(API + "/reminders", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({ note_id: nid ? parseInt(nid) : null, reminder_time: iso })
    });
    if (res.ok) {
      statusEl.innerText = "Reminder set.";
      loadReminders();
      scheduleLocalAlarms(); // re-schedule alarms in browser
    } else {
      const d = await res.json();
      statusEl.innerText = "Failed: " + JSON.stringify(d);
    }
  } catch (e) {
    statusEl.innerText = "Network error setting reminder.";
    console.error(e);
  }
};

async function loadReminders() {
  remindersList.innerHTML = "Loading...";
  try {
    const res = await fetch(API + "/reminders");
    const reminders = await res.json();
    remindersList.innerHTML = "";
    if (!Array.isArray(reminders) || reminders.length === 0) {
      remindersList.innerText = "No reminders";
      return;
    }
    reminders.forEach(r => {
      const div = document.createElement("div");
      div.className = "note-card";
      const t = r.reminder_time;
      div.innerHTML = `<div><strong>Reminder #${r.id}</strong> at ${escapeHtml(t)}</div>
        <div class="small">Note: ${escapeHtml(r.title || "(no note)")}</div>
        <div class="note-actions"><button onclick="deleteReminder(${r.id})">Delete</button></div>`;
      remindersList.appendChild(div);
    });
  } catch (e) {
    remindersList.innerText = "Cannot load reminders";
    console.error(e);
  }
}

async function deleteReminder(id) {
  try {
    const res = await fetch(API + "/reminders/" + id, { method: "DELETE" });
    if (res.ok) {
      loadReminders();
      scheduleLocalAlarms();
    } else {
      alert("Delete failed");
    }
  } catch (e) { alert("Network error"); }
}

// Schedule alarms locally in browser
let localTimers = [];
async function scheduleLocalAlarms() {
  // clear existing timers
  localTimers.forEach(t => clearTimeout(t));
  localTimers = [];

  try {
    const res = await fetch(API + "/reminders");
    const reminders = await res.json();
    const now = Date.now();
    reminders.forEach(r => {
      const ts = Date.parse(r.reminder_time);
      if (isNaN(ts)) return;
      const delta = ts - now;
      if (delta <= 0) {
        // if passed time => trigger immediately
        triggerAlarm(r);
      } else {
        const timerId = setTimeout(() => triggerAlarm(r), delta);
        localTimers.push(timerId);
      }
    });
  } catch (e) {
    console.error("Failed to schedule alarms", e);
  }
}

function triggerAlarm(reminder) {
  // play alarm sound
  if (alarmSound) {
    alarmSound.currentTime = 0;
    alarmSound.play().catch(()=>{ console.warn("autoplay prevented, user interaction required");});
  }
  // show alert
  const noteTitle = reminder.title || "Reminder";
  alert(`🔔 Reminder: ${noteTitle}\nTime: ${reminder.reminder_time}`);
}

// helper
function escapeHtml(str) {
  if (!str) return "";
  return str.replace(/[&<>"']/g, function (m) {
    return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;"})[m];
  });
}

// initial load
loadNotes();
loadReminders();
scheduleLocalAlarms();
initRecognition();
