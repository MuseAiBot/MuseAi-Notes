// MuseAi Notes: private emergency note inbox (Cloudflare Worker).
// Notes live in KV only. Nothing here is public: every note route needs a
// session cookie (owner) or the agent token (Muse checker). No secrets in code:
// SETUP_CODE_HASH, SESSION_SECRET and AGENT_TOKEN_HASH are Worker secrets.
const VERSION = "0.2.0";
const SESSION_DAYS = 30;
const MAX_BODY = 20000;

const enc = new TextEncoder();
function hex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function sha256(text) {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(text)));
}
function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function pbkdf2(passphrase, saltHex, iterations) {
  const salt = Uint8Array.from(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  const key = await crypto.subtle.importKey("raw", enc.encode(passphrase), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
  return hex(bits);
}
async function hmac(secret, text) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
}
async function makeSession(env) {
  const exp = Date.now() + SESSION_DAYS * 86400000;
  const payload = String(exp);
  return payload + "." + (await hmac(env.SESSION_SECRET, payload));
}
async function validSession(env, request) {
  const auth = request.headers.get("authorization") || "";
  let raw = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!raw) {
    const cookie = request.headers.get("cookie") || "";
    const m = cookie.match(/(?:^|;\s*)mn_session=([^;]+)/);
    if (!m) return false;
    raw = decodeURIComponent(m[1]);
  }
  const [payload, sig] = raw.split(".");
  if (!payload || !sig || Number(payload) < Date.now()) return false;
  return timingSafeEqual(sig, await hmac(env.SESSION_SECRET, payload));
}
function sessionCookie(value, maxAge) {
  return "mn_session=" + encodeURIComponent(value) +
    "; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=" + maxAge;
}
function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex, nofollow",
      ...extraHeaders,
    },
  });
}
async function readJson(request) {
  try { return await request.json(); } catch { return null; }
}

export function badgesFor(notes) {
  const total = notes.length;
  const emergencies = notes.filter((n) => n.emergency).length;
  const days = new Set(notes.map((n) => (n.created_at || "").slice(0, 10))).size;
  const defs = [
    ["first-note", "First Note", "Write your first note", total >= 1, "free"],
    ["emergency-ready", "Emergency Ready", "Send one emergency-flagged note", emergencies >= 1, "free"],
    ["note-keeper-10", "Note Keeper", "Write 10 notes", total >= 10, "free"],
    ["note-keeper-50", "Note Keeper II", "Write 50 notes", total >= 50, "free"],
    ["three-day-note", "Three-Day Note", "Notes on 3 different days", days >= 3, "free"],
    ["seven-day-note", "Seven-Day Note", "Notes on 7 different days", days >= 7, "free"],
    ["premium-inbox", "Premium Inbox", "Premium Badge Affiliates Flow member", false, "premium"],
    ["affiliate-note", "Affiliate Note", "Refer a member who joins premium", false, "premium"],
  ];
  return defs.map(([id, name, rule, earned, tier]) => ({ id, name, rule, earned, tier }));
}

async function listNotes(env) {
  const listed = await env.NOTES_KV.list({ prefix: "note:" });
  const notes = [];
  for (const k of listed.keys) {
    const raw = await env.NOTES_KV.get(k.name);
    if (raw) { try { notes.push(JSON.parse(raw)); } catch { /* skip corrupt */ } }
  }
  notes.sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
  return notes;
}

async function loginLocked(env) {
  const raw = await env.NOTES_KV.get("login:fail");
  if (!raw) return false;
  try {
    const f = JSON.parse(raw);
    return f.count >= 5 && f.until > Date.now();
  } catch { return false; }
}
async function recordLoginFail(env) {
  let count = 1;
  const raw = await env.NOTES_KV.get("login:fail");
  if (raw) { try { count = (JSON.parse(raw).count || 0) + 1; } catch { count = 1; } }
  await env.NOTES_KV.put("login:fail",
    JSON.stringify({ count, until: Date.now() + 15 * 60000 }),
    { expirationTtl: 3600 });
}

const PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>MuseAi Notes</title>
<style>
:root{color-scheme:dark}*{box-sizing:border-box}
html,body{width:100%;height:100%}body{margin:0;background:#0b0b10;color:#f2f2f5;font:16px/1.5 system-ui,sans-serif}
main{max-width:760px;margin:0 auto;padding:28px 18px 60px}
h1{font-size:34px;margin:0 0 4px}.sub{color:#a7a7b3;margin:0 0 22px}
.card{background:#15151d;border:1px solid #2a2a36;border-radius:14px;padding:18px;margin:14px 0}
label{display:block;font-size:13px;color:#a7a7b3;margin:12px 0 4px}
input,textarea{width:100%;background:#0e0e14;color:#fff;border:1px solid #333344;
border-radius:9px;padding:11px;font:inherit}
textarea{min-height:150px}
button{background:#e11d2e;color:#fff;border:0;border-radius:9px;padding:11px 18px;
font:inherit;font-weight:700;cursor:pointer;margin-top:14px}
button.ghost{background:#262633}
.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.note{border-top:1px solid #2a2a36;padding:13px 0}
.note h3{margin:0 0 3px}.meta{color:#8b8b99;font-size:13px}
.tag{display:inline-block;background:#3a0d12;color:#ff8a94;border:1px solid #7f1d27;
border-radius:99px;padding:1px 9px;font-size:12px;font-weight:700}
.badge{display:inline-block;border:1px solid #3a3a4d;border-radius:99px;
padding:3px 11px;margin:3px 3px 0 0;font-size:13px;color:#8b8b99}
.badge.earned{color:#ffd166;border-color:#8a6d1f;background:#241c07}
.err{color:#ff8a94}.ok{color:#7ee2a0}.hidden{display:none}
</style></head><body><main>
<h1>MuseAi Notes</h1>
<p class="sub">Private emergency inbox. Drop a note here when chat is not
reachable. Muse checks daily, and again after 6 hours of silence.
Only new notes are reported.</p>

<section id="setup" class="card hidden"><h2>First-time setup</h2>
<p>Enter the one-time setup code Muse gave you, then choose your passphrase.
The setup code stops working after this.</p>
<label>Setup code</label><input id="setupCode" autocomplete="one-time-code">
<label>New passphrase (8+ characters)</label>
<input id="setupPass" type="password" autocomplete="new-password">
<button id="setupBtn">Set passphrase and open inbox</button>
<p id="setupMsg"></p></section>

<section id="login" class="card hidden"><h2>Unlock</h2>
<label>Passphrase</label>
<input id="loginPass" type="password" autocomplete="current-password">
<button id="loginBtn">Unlock inbox</button>
<p id="loginMsg"></p></section>

<section id="app" class="hidden">
<div class="card"><h2>New note</h2>
<label>Title</label><input id="title" maxlength="160" placeholder="Short title">
<label>Note</label><textarea id="body" maxlength="20000"
placeholder="What Muse needs to know"></textarea>
<label class="row"><input id="emergency" type="checkbox" style="width:auto">
Emergency: flag this note</label>
<button id="sendBtn">Save note to inbox</button>
<p id="sendMsg"></p></div>
<div class="card"><h2>Badges</h2><div id="badges"></div>
<p class="meta">Premium badges come through the Premium Badge Affiliates
Flow, inside the one FedPromptly shop subscription. No second checkout.
The emergency inbox itself is free.</p></div>
<div class="card"><div class="row"><h2 style="flex:1">Your notes</h2>
<button id="logoutBtn" class="ghost">Lock</button></div>
<div id="notes"></div></div>
</section>
</main>
<script>
const $=id=>document.getElementById(id);
let memSession="";
function storeSession(v){memSession=v||"";try{if(v)localStorage.setItem("mn_session",v);else localStorage.removeItem("mn_session");}catch(e){}}
function getSession(){if(memSession)return memSession;try{return localStorage.getItem("mn_session")||"";}catch(e){return "";}}
async function api(path,opts){opts=opts||{};opts.credentials="include";opts.headers=Object.assign({},opts.headers||{});const t=getSession();if(t)opts.headers.authorization="Bearer "+t;const r=await fetch(path,opts);
  const d=await r.json().catch(()=>({}));return{r,d};}
function show(id){for(const s of["setup","login","app"])
  $(s).classList.toggle("hidden",s!==id);}
async function load(){
  const{r,d}=await api("/api/notes");
  if(r.status===401){const s=await api("/api/state");
    show(s.d.setup_complete?"login":"setup");return;}
  show("app");
  $("badges").innerHTML=d.badges.map(b=>
    '<span class="badge'+(b.earned?" earned":"")+'" title="'+b.rule+'">'+
    b.name+(b.tier==="premium"?" (premium)":"")+"</span>").join("");
  $("notes").innerHTML=d.notes.length?d.notes.slice().reverse().map(n=>
    '<article class="note"><h3>'+esc(n.title||"(no title)")+
    (n.emergency?' <span class="tag">EMERGENCY</span>':"")+
    '</h3><div class="meta">'+esc(n.created_at)+
    (n.seen_at?" - seen by Muse "+esc(n.seen_at):" - not seen yet")+
    "</div><p>"+esc(n.body)+"</p></article>").join("")
    :"<p class=meta>No notes yet.</p>";
}
function esc(s){return String(s??"").replace(/[&<>"']/g,
  c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
$("setupBtn").onclick=async()=>{
  const{r,d}=await api("/api/setup",{method:"POST",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({code:$("setupCode").value,
      passphrase:$("setupPass").value})});
  $("setupMsg").textContent=r.ok?"Done.":(d.error||"Setup failed");
  if(r.ok&&d.session)storeSession(d.session);$("setupMsg").className=r.ok?"ok":"err";if(r.ok)load();};
$("loginBtn").onclick=async()=>{
  const{r,d}=await api("/api/login",{method:"POST",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({passphrase:$("loginPass").value})});
  $("loginMsg").textContent=r.ok?"":(d.error||"Login failed");
  if(r.ok&&d.session)storeSession(d.session);$("loginMsg").className="err";if(r.ok)load();};
$("sendBtn").onclick=async()=>{
  const{r,d}=await api("/api/notes",{method:"POST",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({title:$("title").value,body:$("body").value,
      emergency:$("emergency").checked})});
  $("sendMsg").textContent=r.ok?"Saved. Muse will see it on the next check."
    :(d.error||"Save failed");
  $("sendMsg").className=r.ok?"ok":"err";
  if(r.ok){$("title").value="";$("body").value="";
    $("emergency").checked=false;load();}};
$("logoutBtn").onclick=async()=>{await api("/api/logout",{method:"POST"});storeSession("");load();};
load();
</script></body></html>`;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === "/health") {
      return json({ ok: true, service: "museai-notes", version: VERSION });
    }
    if (["/","/embed","/gs","/full","/wide","/sites","/frame"].includes(path) && (request.method === "GET" || request.method === "HEAD")) {
      return new Response(request.method === "HEAD" ? null : PAGE, {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store",
          "x-robots-tag": "noindex, nofollow",
          "referrer-policy": "no-referrer",
        },
      });
    }
    if (path === "/api/state") {
      const pass = await env.NOTES_KV.get("auth:pass");
      return json({ setup_complete: Boolean(pass) });
    }
    if (path === "/api/setup" && request.method === "POST") {
      if (await env.NOTES_KV.get("auth:pass")) {
        return json({ error: "Setup already complete" }, 409);
      }
      const data = await readJson(request);
      if (!data || typeof data.code !== "string" ||
          typeof data.passphrase !== "string" || data.passphrase.length < 8) {
        return json({ error: "Setup code and an 8+ character passphrase required" }, 400);
      }
      if (!env.SETUP_CODE_HASH ||
          !timingSafeEqual(await sha256(data.code.trim()), env.SETUP_CODE_HASH)) {
        return json({ error: "Wrong setup code" }, 403);
      }
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      const iterations = 100000;
      const hash = await pbkdf2(data.passphrase, salt, iterations);
      await env.NOTES_KV.put("auth:pass", JSON.stringify({ salt, hash, iterations }));
      const sess = await makeSession(env);
      return json({ ok: true, session: sess }, 200,
        { "set-cookie": sessionCookie(sess, SESSION_DAYS * 86400) });
    }
    if (path === "/api/login" && request.method === "POST") {
      if (await loginLocked(env)) {
        return json({ error: "Too many failed attempts. Wait 15 minutes." }, 429);
      }
      const data = await readJson(request);
      const raw = await env.NOTES_KV.get("auth:pass");
      if (!raw) return json({ error: "Setup not complete" }, 409);
      if (!data || typeof data.passphrase !== "string") {
        return json({ error: "Passphrase required" }, 400);
      }
      const stored = JSON.parse(raw);
      const hash = await pbkdf2(data.passphrase, stored.salt, stored.iterations);
      if (!timingSafeEqual(hash, stored.hash)) {
        await recordLoginFail(env);
        return json({ error: "Wrong passphrase" }, 403);
      }
      await env.NOTES_KV.delete("login:fail");
      const sess = await makeSession(env);
      return json({ ok: true, session: sess }, 200,
        { "set-cookie": sessionCookie(sess, SESSION_DAYS * 86400) });
    }
    if (path === "/api/logout" && request.method === "POST") {
      return json({ ok: true }, 200, { "set-cookie": sessionCookie("", 0) });
    }

    // Agent (Muse checker) routes: bearer token, hash compared.
    if (path.startsWith("/api/agent/")) {
      const auth = request.headers.get("authorization") || "";
      const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
      if (!token || !env.AGENT_TOKEN_HASH ||
          !timingSafeEqual(await sha256(token), env.AGENT_TOKEN_HASH)) {
        return json({ error: "Unauthorized" }, 401);
      }
      if (path === "/api/agent/notes" && request.method === "GET") {
        const since = url.searchParams.get("since") || "";
        const all = await listNotes(env);
        const fresh = all.filter((n) => !since || n.created_at > since);
        return json({
          notes: fresh,
          total: all.length,
          next_cursor: fresh.length ? fresh[fresh.length - 1].created_at : since,
        });
      }
      if (path === "/api/agent/ack" && request.method === "POST") {
        const data = await readJson(request);
        const ids = data && Array.isArray(data.ids) ? data.ids : [];
        let acked = 0;
        for (const id of ids) {
          const key = "note:" + id;
          const raw = await env.NOTES_KV.get(key);
          if (!raw) continue;
          const note = JSON.parse(raw);
          if (!note.seen_at) {
            note.seen_at = new Date().toISOString();
            await env.NOTES_KV.put(key, JSON.stringify(note));
          }
          acked++;
        }
        if (data && typeof data.cursor === "string" && data.cursor) {
          await env.NOTES_KV.put("agent:cursor", data.cursor);
        }
        return json({ ok: true, acked });
      }
      return json({ error: "Not found" }, 404);
    }

    // Owner routes: session cookie required.
    if (path === "/api/notes") {
      if (!(await validSession(env, request))) {
        return json({ error: "Unauthorized" }, 401);
      }
      if (request.method === "GET") {
        const notes = await listNotes(env);
        return json({ notes, badges: badgesFor(notes) });
      }
      if (request.method === "POST") {
        const data = await readJson(request);
        const body = data && typeof data.body === "string" ? data.body.trim() : "";
        if (!body) return json({ error: "Note body required" }, 400);
        if (body.length > MAX_BODY) return json({ error: "Note too long" }, 413);
        const created = new Date().toISOString();
        const id = created + "-" + hex(crypto.getRandomValues(new Uint8Array(6)));
        const note = {
          id,
          title: String(data.title || "").slice(0, 160),
          body,
          emergency: Boolean(data.emergency),
          created_at: created,
          seen_at: null,
        };
        await env.NOTES_KV.put("note:" + id, JSON.stringify(note));
        return json({ ok: true, note }, 201);
      }
    }
    if (path.startsWith("/api/notes/") && request.method === "DELETE") {
      if (!(await validSession(env, request))) {
        return json({ error: "Unauthorized" }, 401);
      }
      await env.NOTES_KV.delete("note:" + decodeURIComponent(path.slice(11)));
      return json({ ok: true });
    }
    return json({ error: "Not found" }, 404);
  },
};
