// The safety net for calls on LeadHive's own tracking numbers (the Twilio side). Two jobs:
//
//  1. Watch. Every 15 minutes it asks the phone side to check itself: Twilio's own call log against what
//     was saved (the last 6 hours each time, 3 days every hour, 14 days four times a day), the numbers, the
//     balance, Google's collection. Anything wrong is emailed to Joe, once a day per problem, with a "back
//     to normal" email when it clears. If the phone side does not answer at all, that is emailed too: it
//     may mean calls are failing.
//  2. Keep a second copy. Once an hour it collects every call and form in full, for every client (linked to
//     a partner or not), and files them in a private Supabase Storage bucket, one file per day. A call that
//     is in the copy is never removed from it, even if it later disappears from the phone side.
//
// It uses the same two Netlify variables as the call feed (LEADHIVE_CALLS_FEED, LEADHIVE_CALLS_KEY) and
// does nothing without them. Emails go through Resend (RESEND_API_KEY) to LEADHIVE_ALERT_EMAIL, or to
// REPLY_TO_EMAIL when that is not set. The copy never touches the tables partners see.
const crypto = require("crypto");
const { serviceClient } = require("./supabase");
const { settings } = require("./calls");

const BUCKET = "own-calls-backup";
const USUAL_HOURS = 72, DEEP_HOURS = 24 * 45;
const RUN_MS = 24000;                 // a scheduled function is stopped at 30 seconds; finish well inside
const TELL_AGAIN_MS = 24 * 3600e3;    // the same problem is emailed at most once a day
const HOUR = 3600e3;

const clip = (v, n) => String(v ?? "").slice(0, n);
const sha = (v) => crypto.createHash("sha256").update(JSON.stringify(v)).digest("hex");
const plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");

// Where the phone side answers. The feed address ends in /portal-feed; its neighbours are /backup-feed and /safety-check.
function addresses(feed) {
  const base = feed.replace(/\/[^/]*$/, "");
  return { backup: base + "/backup-feed", check: base + "/safety-check", portal: base + "/portal.html" };
}

// ---------- the private store (Supabase Storage) ----------
// Strict on purpose: a file that is there but cannot be read is an error, never "empty". Treating it as
// empty would let the next write wipe what it holds.
function bucketStore(sb) {
  let ready = false;
  const files = () => sb.storage.from(BUCKET);
  async function ensure() {
    if (ready) return;
    const got = await sb.storage.getBucket(BUCKET);
    if (got.data) {
      if (got.data.public) throw new Error("the backup store is public; refusing to use it");
    } else {
      const made = await sb.storage.createBucket(BUCKET, { public: false });
      if (made.error && !/already exists|duplicate/i.test(made.error.message || "")) throw new Error("could not make the backup store: " + made.error.message);
    }
    ready = true;
  }
  async function exists(path) {
    const cut = path.lastIndexOf("/"), dir = cut < 0 ? "" : path.slice(0, cut), name = path.slice(cut + 1);
    const { data, error } = await files().list(dir, { limit: 100, search: name });
    if (error) throw new Error("could not look in the backup store: " + error.message);
    return (data || []).some((f) => f.name === name);
  }
  return {
    async read(path) {
      await ensure();
      if (!(await exists(path))) return null;
      const { data, error } = await files().download(path);
      if (error || !data) throw new Error("could not read " + path + " from the backup store: " + ((error && error.message) || "nothing came back"));
      return JSON.parse(await data.text()); // a damaged file throws here, and is then left alone
    },
    async write(path, value) {
      await ensure();
      const { error } = await files().upload(path, Buffer.from(JSON.stringify(value)), { upsert: true, contentType: "application/json", cacheControl: "0" });
      if (error) throw new Error("could not save " + path + " to the backup store: " + error.message);
    },
  };
}

// ---------- the second copy ----------
// The newer version of a call wins, field by field, but a field the copy has is never wiped by a newer
// version that lacks it. A call that had to be rebuilt from Twilio's log after the copy was taken knows less
// than the copy does (no ad click), so the copy's ad click stays.
const empty = (v) => v === undefined || v === null || v === "";
function mergeRecord(old, fresh) {
  if (!fresh || typeof fresh !== "object") return old;
  if (!old || typeof old !== "object") return fresh;
  const out = { ...old };
  let kept = false;
  for (const [k, v] of Object.entries(fresh)) if (!empty(v)) out[k] = v;
  for (const k of Object.keys(old)) if (k !== "kept_from_copy" && !empty(old[k]) && empty(fresh[k])) kept = true;
  const rebuilt = (fresh.refilled === "whole" || fresh.refilled === "start") && !old.refilled;
  if (rebuilt && old.matched && !fresh.matched) {
    out.matched = true;
    if (old.conversion && !fresh.conversion_dropped) out.conversion = old.conversion;
    kept = true;
  }
  if (kept || old.kept_from_copy) out.kept_from_copy = true;
  return out;
}

// Asks for one window. When the phone side says it is too big for one answer, asks for it in two halves.
async function pullWindow(ask, hours, before, out = { calls: new Map(), forms: new Map(), read_ms: 0 }) {
  const got = await ask(hours, before);
  if (got && got.ok === false && got.error === "too_big") {
    if (hours <= 1) throw new Error("one hour of calls is too big for one answer");
    const half = Math.ceil(hours / 2), end = Date.parse(got.to);
    await pullWindow(ask, half, new Date(end).toISOString(), out);
    await pullWindow(ask, hours - half + 1, new Date(end - half * HOUR).toISOString(), out);
    return out;
  }
  if (!got || got.ok !== true || !Array.isArray(got.calls) || !Array.isArray(got.forms)) throw new Error("the copy feed sent something unexpected");
  for (const x of got.calls) if (x && typeof x.id === "string" && x.data && typeof x.data === "object") out.calls.set(x.id, x.data);
  for (const x of got.forms) if (x && typeof x.id === "string" && x.data && typeof x.data === "object") out.forms.set(x.id, x.data);
  out.read_ms = Math.max(out.read_ms, +got.read_ms || 0);
  out.total = got.total_calls;
  return out;
}

const dayOf = (when) => { const t = Date.parse(when); return isNaN(t) ? "undated" : new Date(t).toISOString().slice(0, 10); };
const monthOf = (when) => { const t = Date.parse(when); return isNaN(t) ? "undated" : new Date(t).toISOString().slice(0, 7); };
const sorted = (pairs) => pairs.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

// Files what was pulled. A file is only read and rewritten when what the feed says for it has changed.
async function fileCopy(store, pulled, hashes, now, timeLeft) {
  const groups = new Map();
  const slot = (path, kind) => groups.get(path) || groups.set(path, { kind, rows: [] }).get(path);
  for (const [id, data] of pulled.calls) slot("calls/" + dayOf(data.started) + ".json", "calls").rows.push([id, data]);
  for (const [id, data] of pulled.forms) slot("forms/" + monthOf(data.at) + ".json", "forms").rows.push([id, data]);
  let written = 0, left = 0;
  // Newest first: if time runs short, the recent days are the ones already done.
  for (const [path, g] of [...groups].sort((a, b) => (a[0] < b[0] ? 1 : -1))) {
    const mark = sha(sorted(g.rows));
    if (hashes[path] === mark) continue;
    if (timeLeft() < 4000) { left++; continue; }
    const have = (await store.read(path)) || {};
    const held = have[g.kind] && typeof have[g.kind] === "object" ? have[g.kind] : {};
    for (const [id, data] of g.rows) held[id] = g.kind === "calls" ? mergeRecord(held[id], data) : held[id] || data;
    await store.write(path, { saved_at: new Date(now).toISOString(), [g.kind]: held });
    hashes[path] = mark;
    written++;
  }
  return { written, left };
}

// ---------- the email ----------
const LEVELS = [["urgent", "NEEDS YOU NOW"], ["warn", "TO CHECK"], ["fixed", "ALREADY FIXED, FOR YOUR INFORMATION"]];

function emailFor(problems, { allClear, portal }) {
  if (allClear) {
    return { subject: "LeadHive calls: back to normal", text: ["Hey Joe,", "", "The check on your own tracking numbers is clean again. Nothing needs you.", "", "LeadHive call check"].join("\n") };
  }
  const lines = ["Hey Joe,", "", "The check on your own tracking numbers found this:", ""];
  for (const [level, heading] of LEVELS) {
    const these = problems.filter((p) => p.level === level);
    if (!these.length) continue;
    lines.push(heading);
    for (const p of these) lines.push("- " + p.text);
    lines.push("");
  }
  lines.push("Calls portal: " + portal, "", "You get this once a day for as long as a problem lasts, and one more when it clears.", "", "LeadHive call check");
  const urgent = problems.some((p) => p.level === "urgent"), warn = problems.some((p) => p.level === "warn");
  return { subject: urgent ? "LeadHive calls: needs you now" : warn ? "LeadHive calls: something to check" : "LeadHive calls: missed calls put back", text: lines.join("\n") };
}

async function sendEmail({ subject, text }, fetchImpl = fetch, ms = 6000) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { ok: false, reason: "RESEND_API_KEY is not set in Netlify" };
  const to = String(process.env.LEADHIVE_ALERT_EMAIL || process.env.REPLY_TO_EMAIL || "hello@leadhivenz.com").trim();
  const r = await fetchImpl("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.RESEND_FROM_EMAIL || "LeadHive <onboarding@resend.dev>", to: [to], subject, text }),
    signal: AbortSignal.timeout(Math.max(1500, Math.min(6000, ms))),
  });
  return r.ok ? { ok: true } : { ok: false, reason: "Resend answered " + r.status };
}

// Sends one email that says it is only a test, so the alert path can be proven without anything being wrong.
async function testEmail(fetchImpl = fetch) {
  if (!settings()) return { ok: false, reason: "not_set_up" };
  try {
    return await sendEmail({ subject: "LeadHive calls: test of the alert email", text: ["Hey Joe,", "", "This is only a test. Nothing is wrong.", "", "It proves that the check on your own tracking numbers can reach you. Real alerts come from this address with a subject starting \"LeadHive calls:\".", "", "LeadHive call check"].join("\n") }, fetchImpl);
  } catch (e) { return { ok: false, reason: clip(e.message, 120) }; }
}

// ---------- one run ----------
// A promise that gives up after "ms", so one hung request cannot use up the whole run.
function within(promise, ms, what) {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(what + " took too long")), ms); })]).finally(() => clearTimeout(timer));
}

// Problems that often clear by themselves. They are only passed on after three runs in a row.
const SOFT = new Set(["check_failed", "calls_waiting"]);

// "backup" says whether this run also refreshes the second copy; "deep" looks back 45 days instead of 3.
// Returns what happened. It never throws: whatever goes wrong becomes a problem to tell Joe about.
async function runSafety({ backup = true, deep = false, sb, store, fetchImpl = fetch, now = Date.now(), send } = {}) {
  const s = settings();
  if (!s) return { ok: false, reason: "not_set_up" };
  const began = Date.now(), timeLeft = () => RUN_MS - (Date.now() - began);
  const at = addresses(s.feed), headers = { Authorization: "Bearer " + s.key };
  const found = [], out = { ok: true, at: new Date(now).toISOString() };
  send = send || ((mail) => sendEmail(mail, fetchImpl, timeLeft() - 1500));

  // What the last run left: which files are filed, what has been emailed, how the last copy went.
  let state = null;
  try {
    const raw = store || bucketStore(sb || serviceClient());
    const patience = () => Math.max(1000, Math.min(8000, timeLeft() - 1500));
    store = { read: (p) => within(raw.read(p), patience(), "reading " + p), write: (p, v) => within(raw.write(p, v), patience(), "saving " + p) };
    try { state = (await store.read("state.json")) || {}; }
    catch (e) {
      if (!(e instanceof SyntaxError)) throw e;
      state = {}; out.state_reset = true; // its own notes are damaged: start them again. The day files are untouched.
    }
  } catch (e) {
    out.store_error = clip(e.message, 160);
    found.push({ code: "backup_store", key: "backup_store", level: "urgent", text: `The second copy of your calls cannot be read (${clip(e.message, 120)}). The calls themselves are still saved on Twilio.` });
  }
  const st = state && typeof state === "object" && !Array.isArray(state) ? state : {};
  for (const k of ["hashes", "alerts", "backup", "seen"]) st[k] = st[k] && typeof st[k] === "object" && !Array.isArray(st[k]) ? st[k] : {};

  // 1. Ask the phone side to check itself. This comes first: it is the part that finds calls going missing.
  const q = new URLSearchParams({ hours: String(deep ? 24 * 14 : backup ? USUAL_HOURS : 6) });
  if (st.backup.at) { q.set("backup_at", st.backup.at); q.set("backup_ok", (st.backup.fails || 0) >= 3 ? "0" : "1"); q.set("backup_calls", String(st.backup.calls || 0)); }
  let report = null, why = "";
  for (let attempt = 0; attempt < 2 && !report && timeLeft() > 12000; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 1500));
    try {
      const res = await fetchImpl(at.check + "?" + q, { headers, signal: AbortSignal.timeout(Math.min(10000, timeLeft() - 6000)) });
      if (!res.ok) { why = "it answered " + res.status; if (res.status === 401 || res.status === 404) break; continue; }
      const body = await res.json();
      if (body && body.ok === true && Array.isArray(body.problems)) report = body; else why = "it sent something unexpected";
    } catch (e) { why = e.name === "TimeoutError" ? "it took too long to answer" : "it could not be reached"; }
  }
  if (report) {
    out.check = { healthy: !!report.healthy, problems: report.problems.length, refilled: report.calls && Array.isArray(report.calls.refilled) ? report.calls.refilled.length : 0 };
    for (const p of report.problems) if (p && p.key && p.text) found.push({ code: clip(p.code, 40), key: clip(p.key, 200), level: ["urgent", "warn", "fixed"].includes(p.level) ? p.level : "warn", text: clip(p.text, 400) });
  } else {
    out.check = { error: why || "there was no time left to ask" };
    found.push({ code: "phone_side_silent", key: "phone_side_silent", level: "urgent", text: `The phone side did not answer its check (${out.check.error}). If Twilio's call handlers are down, calls to every tracking number are failing right now. Ring one of your tracking numbers to test, and look at status.twilio.com.` });
  }

  // 2. Refresh the second copy.
  if (backup && state) {
    const span = deep ? DEEP_HOURS : USUAL_HOURS;
    try {
      if (timeLeft() < 9000) throw new Error("ran out of time before it started");
      const ask = async (hours, before) => {
        const res = await fetchImpl(at.backup + "?" + new URLSearchParams({ hours: String(hours), before }), { headers, signal: AbortSignal.timeout(Math.max(1000, Math.min(10000, timeLeft() - 5000))) });
        if (!res.ok) throw new Error("the copy feed answered " + res.status);
        return res.json();
      };
      // The window starts on a day boundary, so the oldest day in it is whole and its file is not rewritten every hour.
      // It ends on the next whole hour, so the number of hours asked for is exact.
      const end = (Math.floor(now / HOUR) + 2) * HOUR, start = Math.floor((now - span * HOUR) / (24 * HOUR)) * 24 * HOUR;
      const pulled = await pullWindow(ask, (end - start) / HOUR, new Date(end).toISOString());
      const filed = await fileCopy(store, pulled, st.hashes, now, timeLeft);
      st.backup = { at: new Date(now).toISOString(), calls: pulled.calls.size, forms: pulled.forms.size, fails: 0, read_ms: pulled.read_ms };
      out.backup = { ok: true, calls: pulled.calls.size, forms: pulled.forms.size, written: filed.written, left: filed.left };
    } catch (e) {
      st.backup.fails = (st.backup.fails || 0) + 1;
      st.backup.error = clip(e.message, 120);
      out.backup = { ok: false, error: clip(e.message, 160), fails: st.backup.fails };
    }
  }
  // These two last from one hourly copy to the next, so they are raised on the runs in between as well.
  // One bad hour is not news. Three in a row is.
  if ((st.backup.fails || 0) >= 3) found.push({ code: "backup_failed", key: "backup_failed", level: "urgent", text: `The second copy of your calls has not updated for ${st.backup.fails} tries in a row (${st.backup.error || "no reason given"}). The calls are still saved on Twilio, but there is no fresh copy outside it.` });
  if ((st.backup.read_ms || 0) > 5000) found.push({ code: "store_slow", key: "store_slow", level: "warn", text: `Reading the saved calls on Twilio took ${Math.round(st.backup.read_ms / 1000)} seconds. Past 8 the calls portal stops loading. Tell Claude: the older calls need moving aside.` });

  // 3. Work out what is news. A problem that often clears by itself only counts on its third run in a row.
  const seen = {};
  let problems = found.filter((p) => {
    if (!SOFT.has(p.code)) return true;
    seen[p.key] = (+st.seen[p.key] || 0) + 1;
    return seen[p.key] >= 3;
  });
  st.seen = seen;
  for (const k of Object.keys(st.alerts)) if (!(now - Date.parse(st.alerts[k]) < 7 * 24 * HOUR)) delete st.alerts[k];
  const keepFrom = new Date(now - 60 * 24 * HOUR).toISOString().slice(0, 7);
  for (const k of Object.keys(st.hashes)) { const m = k.match(/(\d{4}-\d{2})/); if (m && m[1] < keepFrom) delete st.hashes[k]; }
  st.updated = new Date(now).toISOString();

  // 4. Remember all that BEFORE emailing. If it cannot be saved, the copy is not being kept either, and there is
  //    no record of what has been emailed: that is itself urgent, and the emails fall back to a fixed timetable.
  let canSave = !!state;
  if (state) {
    st.open = problems.filter((p) => p.level !== "fixed").map((p) => p.key);
    try { await store.write("state.json", st); }
    catch (e) {
      canSave = false;
      out.store_error = clip(e.message, 160);
      problems = problems.filter((p) => p.code !== "backup_failed");
      problems.push({ code: "backup_store", key: "backup_store", level: "urgent", text: `The second copy of your calls cannot be saved (${clip(e.message, 120)}). The calls themselves are still saved on Twilio, but there is no fresh copy outside it.` });
    }
  }
  const lasting = problems.filter((p) => p.level !== "fixed").map((p) => p.key);
  out.problems = problems.map((p) => ({ code: p.code, level: p.level }));

  // 5. Tell Joe: a new problem now, a lasting one once a day, and once when everything has cleared.
  //    With nowhere to note what was emailed: urgent things on the first run of each hour, the rest four times a day.
  const clock = new Date(now), firstOfHour = clock.getUTCMinutes() < 15;
  const due = canSave
    ? problems.filter((p) => !(now - Date.parse(st.alerts[p.key]) < TELL_AGAIN_MS))
    : problems.filter((p) => firstOfHour && (p.level === "urgent" || clock.getUTCHours() % 6 === 0));
  const allClear = canSave && !due.length && !lasting.length && !!st.told && !!report;
  if (due.length || allClear) {
    let sent = { ok: false, reason: "ran out of time" };
    try { if (timeLeft() > 3000) sent = await send(emailFor(due, { allClear, portal: at.portal })); }
    catch (e) { sent = { ok: false, reason: clip(e.message, 120) }; }
    if (sent.ok) {
      out.emailed = allClear ? ["all_clear"] : due.map((p) => p.code);
      if (allClear) { st.alerts = {}; st.told = false; } // a problem that comes back after this is news again
      else {
        for (const p of due) st.alerts[p.key] = new Date(now).toISOString();
        // "told" means Joe has an email about a problem that is still open, so he is owed one when it clears.
        st.told = !!st.told || due.some((p) => p.level !== "fixed");
      }
      if (canSave) {
        try { await store.write("state.json", st); }
        catch (e) { out.store_error = clip(e.message, 160); console.error("calls-safety: sent an email but could not note it, so it may be sent again: " + e.message); }
      }
    } else {
      out.email_error = sent.reason;
      console.error("calls-safety: could not email Joe (" + sent.reason + "). What it would have said: " + problems.map((p) => p.text).join(" | "));
    }
  }
  out.took_ms = Date.now() - began;
  return out;
}

module.exports = { runSafety, bucketStore, mergeRecord, pullWindow, fileCopy, emailFor, sendEmail, testEmail, addresses, within, BUCKET };
