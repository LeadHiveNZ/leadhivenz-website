// Collects finished calls from LeadHive's own tracking numbers (the Twilio side) and puts them in the
// partner's portal, so there is no CSV to export and upload for those partners.
//
// Two Netlify environment variables switch it on (both come from "npm run portal-link" on the Twilio side):
//   LEADHIVE_CALLS_FEED = the address of the call feed
//   LEADHIVE_CALLS_KEY  = the key that opens it
// Without them this does nothing at all.
//
// Each call is known by its id (kept in calls.nimbata_call_id), so collecting the same call twice never
// adds it twice. A call arrives when it ends; its recording, AI summary and job value are filled in when
// they are ready a minute or two later. What a partner or Joe typed is never overwritten.
const { serviceClient } = require("./supabase");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CALL_ID = /^[A-Za-z0-9_-]{6,64}$/;
const OUTCOMES = ["answered", "missed", "voicemail"];
const MAX_HOURS = 24 * 45;

const text = (v, max) => { const s = String(v ?? "").trim().slice(0, max); return s || null; };

function settings() {
  const feed = String(process.env.LEADHIVE_CALLS_FEED || "").trim();
  const key = String(process.env.LEADHIVE_CALLS_KEY || "").trim();
  const local = process.env.LEADHIVE_CALLS_TEST === "1" && /^http:\/\/(127\.0\.0\.1|localhost):\d+\//.test(feed); // our own tests only
  return (/^https:\/\/[a-z0-9.-]+\/[\w/-]+$/i.test(feed) || local) && key.length >= 32 ? { feed, key } : null;
}

// The month a call belongs to is the month on the partner's own clock, as it is for uploaded calls.
function ymIn(date, tz) {
  let parts;
  try { parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz || "Pacific/Auckland", year: "numeric", month: "2-digit" }).formatToParts(date); }
  catch (e) { parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Pacific/Auckland", year: "numeric", month: "2-digit" }).formatToParts(date); }
  return parts.find((p) => p.type === "year").value + "-" + parts.find((p) => p.type === "month").value;
}

// One call from the feed, checked and trimmed. Returns null for anything that does not look right.
function tidy(c, now) {
  if (!c || typeof c !== "object" || !CALL_ID.test(String(c.id || "")) || !UUID.test(String(c.partner || ""))) return null;
  const at = new Date(c.called_at);
  if (isNaN(at) || at.getTime() > now + 3600e3 || at.getTime() < now - (MAX_HOURS + 24) * 3600e3) return null;
  const duration = Math.min(86400, Math.max(0, Math.round(+c.duration_sec) || 0));
  const value = +c.estimated_value;
  const recording = text(c.recording_url, 500);
  return {
    id: String(c.id), partner: String(c.partner).toLowerCase(), at,
    caller_number: text(c.caller, 40) || "Unknown",
    duration_sec: duration,
    outcome: OUTCOMES.includes(c.outcome) ? c.outcome : duration >= 20 ? "answered" : "missed",
    tracking_number: text(c.tracking_number, 40),
    source: text(c.source, 60),
    campaign: text(c.campaign, 200),
    keyword: text(c.keyword, 200),
    recording_url: recording && /^https:\/\/[^\s"'<>]+$/.test(recording) ? recording : null,
    summary: String(c.summary ?? "").replace(/\s+/g, " ").trim().slice(0, 700),
    estimated_value: isFinite(value) && value > 0 && value < 1e7 ? value : null,
    tags: (Array.isArray(c.tags) ? c.tags : []).slice(0, 20).map((t) => String(t).slice(0, 60)),
    rating: isFinite(+c.rating) ? Math.min(5, Math.max(0, +c.rating)) : 0,
  };
}

const rawOf = (c) => ({ _src: "own-number", _tz: "utc", tags: c.tags, rating: c.rating });

// What should change on a call that is already in the portal. Facts follow the phone system; the summary
// and Joe's estimate are only filled while they are still empty, so an edit made in the portal stays.
function changesFor(old, c) {
  const set = {};
  for (const f of ["duration_sec", "outcome"]) if (old[f] !== c[f]) set[f] = c[f];
  for (const f of ["tracking_number", "source", "campaign", "keyword", "recording_url"]) if (c[f] && old[f] !== c[f]) set[f] = c[f];
  if (c.summary && !String(old.summary || "").trim()) set.summary = c.summary;
  if (c.estimated_value != null && old.estimated_value == null) set.estimated_value = c.estimated_value;
  // The database hands JSON back with its keys in its own order, so compare what is inside, not the text.
  const raw = old.raw && typeof old.raw === "object" ? old.raw : null;
  const sameRaw = raw && raw._src === "own-number" && raw._tz === "utc" && Array.isArray(raw.tags) && raw.tags.join("\n") === c.tags.join("\n") && raw.rating === c.rating;
  if ((!raw || raw._src === "own-number") && !sameRaw) set.raw = rawOf(c);
  return set;
}

async function readFeed({ feed, key }, hours, fetchImpl) {
  const res = await fetchImpl(feed + "?hours=" + hours, { headers: { Authorization: "Bearer " + key }, signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error("the call feed answered " + res.status);
  const data = await res.json();
  if (!data || data.ok !== true || !Array.isArray(data.calls)) throw new Error("the call feed sent something unexpected");
  return data;
}

// Collect and save. Returns what happened; throws only when the feed or the database cannot be reached,
// in which case nothing half-done is left behind that the next run cannot finish.
async function syncCalls({ hours = 72, sb, fetchImpl = fetch, now = Date.now() } = {}) {
  const s = settings();
  if (!s) return { ok: false, reason: "not_set_up" };
  const span = Math.min(MAX_HOURS, Math.max(1, Math.round(+hours) || 72));
  const data = await readFeed(s, span, fetchImpl);
  const out = { ok: true, seen: data.calls.length, added: 0, updated: 0, skipped: 0, unlinked: Array.isArray(data.unlinked) ? data.unlinked.length : 0 };

  const byId = new Map();
  for (const c of data.calls) { const t = tidy(c, now); if (t) byId.set(t.id, t); else out.skipped++; }
  if (!byId.size) return out;
  sb = sb || serviceClient();

  // Only partners that exist and are active take calls, the same rule as the enquiry webhook.
  const partnerIds = [...new Set([...byId.values()].map((c) => c.partner))];
  const { data: clients, error: e1 } = await sb.from("clients").select("id, active, timezone").in("id", partnerIds);
  if (e1) throw new Error("could not read partners: " + e1.message);
  const partners = new Map((clients || []).filter((c) => c.active).map((c) => [String(c.id).toLowerCase(), c]));
  const calls = [...byId.values()].filter((c) => partners.has(c.partner));
  out.skipped += byId.size - calls.length;

  const have = new Map();
  for (let i = 0; i < calls.length; i += 100) {
    const ids = calls.slice(i, i + 100).map((c) => c.id);
    const { data: rows, error } = await sb.from("calls")
      .select("id, client_id, nimbata_call_id, duration_sec, outcome, tracking_number, source, campaign, keyword, recording_url, summary, estimated_value, raw")
      .in("nimbata_call_id", ids);
    if (error) throw new Error("could not read calls: " + error.message);
    for (const r of rows || []) have.set(String(r.client_id).toLowerCase() + "|" + r.nimbata_call_id, r);
  }

  const fresh = [], changed = [];
  for (const c of calls) {
    const old = have.get(c.partner + "|" + c.id);
    if (!old) {
      fresh.push({
        client_id: c.partner, ym: ymIn(c.at, partners.get(c.partner).timezone), called_at: c.at.toISOString(),
        caller_number: c.caller_number, duration_sec: c.duration_sec, outcome: c.outcome, tracking_number: c.tracking_number,
        source: c.source, campaign: c.campaign, keyword: c.keyword, recording_url: c.recording_url,
        nimbata_call_id: c.id, summary: c.summary, estimated_value: c.estimated_value, raw: rawOf(c),
      });
      continue;
    }
    const set = changesFor(old, c);
    if (Object.keys(set).length) changed.push({ id: old.id, set });
  }

  // New calls first: a lead must reach the partner even if filling in an older call fails.
  if (fresh.length) {
    const { error } = await sb.from("calls").insert(fresh);
    if (!error) out.added += fresh.length;
    else if (error.code === "23505") {
      // Another run added one of these a moment ago. Add them one at a time and let the repeats fall away.
      for (const row of fresh) {
        const { error: e } = await sb.from("calls").insert(row);
        if (!e) out.added++;
        else if (e.code !== "23505") throw new Error("could not add a call: " + e.message);
      }
    } else throw new Error("could not add calls: " + error.message);
  }

  // Then fill in what has arrived since. One call that cannot be updated does not hold up the others.
  let why = "";
  for (const { id, set } of changed) {
    const { error } = await sb.from("calls").update(set).eq("id", id);
    if (error) { out.failed = (out.failed || 0) + 1; why = why || error.message; } else out.updated++;
  }
  if (why) {
    console.error("calls: " + out.failed + " call(s) could not be updated: " + why
      + (/Partners can only change/.test(why) ? "  -> run supabase/add-own-calls.sql in the Supabase SQL editor (once)." : ""));
  }
  return out;
}

module.exports = { syncCalls, settings, tidy, changesFor, ymIn, MAX_HOURS };
