// POST /api/calls-sync  — "there is a new call, come and collect it".
// LeadHive's own tracking numbers send this the moment a recording or an AI summary is ready, so a call
// shows in the partner's portal within seconds instead of at the next 5 minute check.
//   headers: x-leadhive-key: <LEADHIVE_CALLS_KEY>
// The message carries no call details. This function then collects the last day of calls itself.
const crypto = require("crypto");
const { json } = require("./_shared/supabase");
const { syncCalls, settings } = require("./_shared/calls");
const { runSafety, testEmail } = require("./_shared/safety");

const same = (a, b) => {
  const x = crypto.createHash("sha256").update(String(a)).digest(), y = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
};

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error: "POST only" });
  const s = settings();
  if (!s) return json(503, { error: "Not set up" });
  const key = String(event.headers["x-leadhive-key"] || event.headers["X-Leadhive-Key"] || "").trim();
  if (!key || !same(key, s.key)) return json(401, { error: "Unknown key" });
  // { "safety": true } runs the safety check and the second copy now instead (they also run by themselves:
  // see calls-safety.js). { "deep": true } looks back 45 days. The answer has counts only, no call details.
  let body = {};
  try { body = JSON.parse(event.body || "{}") || {}; } catch (e) { body = {}; }
  // { "safety": true, "test_email": true } only sends Joe a test email, to prove alerts can reach him.
  if (body.safety === true && body.test_email === true) return json(200, await testEmail());
  if (body.safety === true) return json(200, await runSafety({ backup: true, deep: body.deep === true }));
  try {
    const result = await syncCalls({ hours: 24 });
    return json(200, result);
  } catch (e) {
    console.error("calls-sync failed:", e.message);
    return json(502, { ok: false, error: "Could not collect calls. The 5 minute check will try again." });
  }
};
