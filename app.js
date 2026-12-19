// MuseAi Notes public demo: local-only, never sends anything anywhere.
"use strict";
const KEY = "museai-notes-demo-v1";
function loadNotes() {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
}
function badgesFor(notes) {
  const total = notes.length;
  const emergencies = notes.filter((n) => n.emergency).length;
  const days = new Set(notes.map((n) => (n.created_at || "").slice(0, 10))).size;
  return [
    ["First Note", total >= 1, "free"],
    ["Emergency Ready", emergencies >= 1, "free"],
    ["Note Keeper", total >= 10, "free"],
    ["Note Keeper II", total >= 50, "free"],
    ["Three-Day Note", days >= 3, "free"],
    ["Seven-Day Note", days >= 7, "free"],
    ["Premium Inbox", false, "premium"],
    ["Affiliate Note", false, "premium"],
  ].map(([name, earned, tier]) => ({ name, earned, tier }));
}
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function render() {
  const notes = loadNotes();
  document.getElementById("badges").innerHTML = badgesFor(notes).map((b) =>
    '<span class="badge' + (b.earned ? " earned" : "") + '">' + b.name +
    (b.tier === "premium" ? " (premium)" : "") + "</span>").join("");
  document.getElementById("notes").innerHTML = notes.length
    ? notes.slice().reverse().map((n) =>
      '<article class="note"><strong>' + esc(n.title || "(no title)") + "</strong>" +
      (n.emergency ? ' <span class="tag">EMERGENCY</span>' : "") +
      '<div class="meta">' + esc(n.created_at) + "</div><p>" + esc(n.body) + "</p></article>").join("")
    : '<p class="meta">No demo notes yet.</p>';
}
if (typeof document !== "undefined") {
  document.getElementById("add").addEventListener("click", () => {
    const body = document.getElementById("body").value.trim();
    if (!body) return;
    const notes = loadNotes();
    notes.push({
      title: document.getElementById("title").value.slice(0, 160),
      body,
      emergency: document.getElementById("emergency").checked,
      created_at: new Date().toISOString(),
    });
    localStorage.setItem(KEY, JSON.stringify(notes));
    document.getElementById("title").value = "";
    document.getElementById("body").value = "";
    document.getElementById("emergency").checked = false;
    render();
  });
  render();
}
if (typeof module !== "undefined") module.exports = { badgesFor };
