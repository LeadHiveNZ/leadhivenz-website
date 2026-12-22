// Checks for the calls safety net (netlify/functions/_shared/safety.js). Run with: node scripts/test-calls-safety.js
// Nothing goes to the internet and nothing touches Supabase: the phone side, the storage bucket and the
// email service are all pretend ones in this file.
const path = require("path"), Module = require("module");

// A pretend Supabase with just the storage calls the code uses.
const bucket = { made: null, public: false, files: new Map(), fail: {}, log: [] };
const fakeSb = {
  storage: {
    async getBucket(id) { bucket.log.push("getBucket"); if (bucket.fail.getBucket) return { data: null, error: { message: "boom" } }; return bucket.made === id ? { data: { id, public: bucket.public }, error: null } : { data: null, error: { message: "Bucket not found" } }; },
    async createBucket(id, opts) { bucket.log.push("createBucket:" + JSON.stringify(opts)); if (bucket.fail.createBucket) return { data: null, error: { message: "not allowed" } }; bucket.made = id; bucket.public = !!opts.public; return { data: { name: id }, error: null }; },
    from(id) {
      return {
        async list(dir, opts) {
          bucket.log.push("list:" + dir + ":" + opts.search);
          if (bucket.fail.list) return { data: null, error: { message: "list failed" } };
          const prefix = dir ? dir + "/" : "";
          return { data: [...bucket.files.keys()].filter((k) => k.startsWith(prefix) && !k.slice(prefix.length).includes("/") && k.slice(prefix.length).includes(opts.search)).map((k) => ({ name: k.slice(prefix.length) })), error: null };
        },
        async download(p) { bucket.log.push("download:" + p); if (bucket.fail.download && p.includes(bucket.fail.download)) return { data: null, error: { message: "download failed" } }; const v = bucket.files.get(p); return { data: { text: async () => v }, error: null }; },
        async upload(p, body, opts) { bucket.log.push("upload:" + p + ":" + JSON.stringify(opts)); if (bucket.fail.upload && p.includes(bucket.fail.upload)) return { data: null, error: { message: "upload failed" } }; bucket.files.set(p, body.toString()); return { data: { path: p }, error: null }; },
      };
    },
  },
};
const realLoad = Module._load;
Module._load = function (id, ...rest) { return id === "@supabase/supabase-js" ? { createClient: () => fakeSb } : realLoad.call(this, id, ...rest); };

const KEY = "k".repeat(40), FEED = "http://127.0.0.1:9/portal-feed";
const setEnv = () => Object.assign(process.env, { LEADHIVE_CALLS_FEED: FEED, LEADHIVE_CALLS_KEY: KEY, LEADHIVE_CALLS_TEST: "1", RESEND_API_KEY: "re_test", RESEND_FROM_EMAIL: "LeadHive <portal@example.test>", LEADHIVE_ALERT_EMAIL: "joe@example.test", SUPABASE_URL: "http://127.0.0.1:9", SUPABASE_SERVICE_ROLE_KEY: "service-test" });
setEnv();
const safety = require(path.join(__dirname, "../netlify/functions/_shared/safety.js"));

let passed = 0, failed = 0;
const check = (name, ok, detail) => { ok ? passed++ : failed++; console.log((ok ? "PASS  " : "FAIL  ") + name + (ok ? "" : "\n      " + JSON.stringify(detail))); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const H = 3600e3, D = 24 * H;
// A fixed clock at 03:20 UTC, so "four times a day" and day boundaries are the same on every run.
const T0 = Date.UTC(2026, 11, 22, 3, 20, 0), iso = (ago, from = T0) => new Date(from - ago).toISOString();

// ---- a pretend phone side, email service and store
const phone = { calls: {}, forms: {}, problems: [], refilled: 0, limit: Infinity, read_ms: 12, check: "ok", backup: "ok", asked: [] };
const mails = []; let mailStatus = 200;
const answer = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
async function fakeFetch(url, opts = {}) {
  const u = new URL(url);
  if (u.hostname === "api.resend.com") { if (mailStatus === 200) mails.push({ ...JSON.parse(opts.body), auth: opts.headers.Authorization }); return answer(mailStatus, {}); }
  phone.asked.push({ path: u.pathname, q: Object.fromEntries(u.searchParams), auth: (opts.headers || {}).Authorization });
  if (u.pathname === "/safety-check") {
    const how = Array.isArray(phone.check) ? phone.check.shift() || "ok" : phone.check;
    if (how === "throw") throw Object.assign(new Error("network"), { name: "TypeError" });
    if (how !== "ok") return answer(+how, {});
    return answer(200, { ok: true, healthy: !phone.problems.some((p) => p.level !== "fixed"), problems: phone.problems, calls: { refilled: Array.from({ length: phone.refilled }, () => ({})) } });
  }
  if (u.pathname === "/backup-feed") {
    if (phone.backup !== "ok") return answer(+phone.backup, {});
    const to = Date.parse(u.searchParams.get("before")), from = to - +u.searchParams.get("hours") * H;
    const inside = (when) => { const t = Date.parse(when); return t >= from && t < to; };
    const calls = Object.entries(phone.calls).filter(([, d]) => inside(d.started) || isNaN(Date.parse(d.started))).map(([id, data]) => ({ id, data }));
    const forms = Object.entries(phone.forms).filter(([, d]) => inside(d.at)).map(([id, data]) => ({ id, data }));
    const span = { from: new Date(from).toISOString(), to: new Date(to).toISOString() };
    if (calls.length > phone.limit) return answer(200, { ok: false, error: "too_big", ...span });
    return answer(200, { ok: true, ...span, calls, forms, total_calls: Object.keys(phone.calls).length, read_ms: phone.read_ms });
  }
  return answer(404, {});
}
function memoryStore() {
  const files = new Map(), log = [];
  const s = {
    files, log, fail: {}, // set s.fail = {read: "part of a path"} to make that file fail
    async read(p) { log.push("read:" + p); if (s.fail.read && p.includes(s.fail.read)) throw new Error("could not read " + p); return files.has(p) ? JSON.parse(files.get(p)) : null; },
    async write(p, v) { log.push("write:" + p); if (s.fail.write && p.includes(s.fail.write)) throw new Error("could not save " + p); files.set(p, JSON.stringify(v)); },
  };
  return s;
}
const held = (store, kind = "calls") => Object.assign({}, ...[...store.files].filter(([p]) => p.startsWith(kind + "/")).map(([, v]) => JSON.parse(v)[kind]));
const go = (store, opts = {}) => safety.runSafety({ store, fetchImpl: fakeFetch, now: T0, ...opts });

(async () => {
  // ---- switched off
  delete process.env.LEADHIVE_CALLS_FEED;
  check("without the two Netlify values it does nothing at all", same(await go(memoryStore()), { ok: false, reason: "not_set_up" }) && phone.asked.length === 0);
  setEnv();
  check("it finds its three addresses from the feed address", same(safety.addresses("https://x-1234-dev.twil.io/portal-feed"), { backup: "https://x-1234-dev.twil.io/backup-feed", check: "https://x-1234-dev.twil.io/safety-check", portal: "https://x-1234-dev.twil.io/portal.html" }));

  // ---- the second copy
  for (let i = 0; i < 12; i++) phone.calls["CA" + i] = { client: i % 2 ? "Linked Sparky" : "Unlinked Handyman", from: "+6421555" + (1000 + i), started: iso(i * 6 * H + 600000), talk_seconds: i, transcript: "Caller: hello " + i };
  phone.calls.UNDATED = { client: "Linked Sparky", started: "not a date" };
  phone.forms.F1 = { client: "Linked Sparky", at: iso(5 * H), fields: [["Name", "Pat"]] };
  const store = memoryStore();
  const first = await go(store);
  check("first run: the phone side is checked, then every call and form is copied", first.ok && first.check.healthy === true && first.backup.ok && first.backup.calls === 13 && first.backup.forms === 1 && same(phone.asked.map((a) => a.path), ["/safety-check", "/backup-feed"]), first);
  check("both are asked with the key in the header", phone.asked.every((a) => a.auth === "Bearer " + KEY));
  check("the first check asks for 3 days and has no news of a copy yet", phone.asked[0].q.hours === "72" && !("backup_at" in phone.asked[0].q), phone.asked[0].q);
  check("every call is in the copy exactly as the phone side has it, linked to a partner or not", same(Object.keys(held(store)).sort(), Object.keys(phone.calls).sort()) && Object.entries(held(store)).every(([id, d]) => same(d, phone.calls[id])));
  check("one file per day, one for calls with no date, forms by month, and its own notes", [...store.files.keys()].includes("calls/2026-12-22.json") && [...store.files.keys()].includes("calls/undated.json") && [...store.files.keys()].includes("forms/2026-12.json") && [...store.files.keys()].includes("state.json")
    && Object.keys(JSON.parse(store.files.get("calls/2026-12-22.json")).calls).every((id) => phone.calls[id].started.startsWith("2026-12-22")), [...store.files.keys()]);
  check("the form is copied", same(held(store, "forms").F1, phone.forms.F1));
  check("no email when all is well", mails.length === 0 && !first.emailed);
  check("what it reports back holds no caller, transcript or key", !/6421555|hello|kkkkk|re_test/.test(JSON.stringify(first)), first);

  phone.asked.length = 0; store.log.length = 0;
  const second = await go(store, { now: T0 + 15 * 60000 * 4 });
  check("an hour later with nothing new: no day file is read or written", second.backup.written === 0 && same(store.log, ["read:state.json", "write:state.json"]), store.log);
  check("the check is now told how the copy went", phone.asked[0].q.backup_at === iso(0) && phone.asked[0].q.backup_ok === "1" && phone.asked[0].q.backup_calls === "13", phone.asked[0].q);
  phone.asked.length = 0;
  await go(store, { now: T0 + 15 * 60000 * 5, backup: false });
  check("a run between copies has the phone side check the last 6 hours, and asks for no copy", same(phone.asked.map((a) => [a.path, a.q.hours]), [["/safety-check", "6"]]), phone.asked);

  phone.calls.CA1.notes = { summary: ["Booked for Thursday"], tags: ["Qualified Lead"] };
  store.log.length = 0;
  const third = await go(store, { now: T0 + 2 * H });
  check("one call gains notes: only that day's file is rewritten", third.backup.written === 1 && store.log.filter((l) => l.startsWith("write:calls/")).length === 1 && held(store).CA1.notes.tags[0] === "Qualified Lead", store.log);

  // Calls vanish from the phone side; one comes back without its notes.
  const gone = phone.calls; phone.calls = { CA1: { ...gone.CA1, notes: undefined, transcript: undefined, talk_seconds: 99 }, NEW: { client: "Linked Sparky", started: iso(20 * 60000) } };
  delete phone.calls.CA1.notes; delete phone.calls.CA1.transcript;
  await go(store, { now: T0 + 3 * H });
  check("calls that vanish from the phone side stay in the copy", Object.keys(held(store)).length === 14 && !!held(store).CA11 && !!held(store).UNDATED && !!held(store).NEW, Object.keys(held(store)));
  check("a call that comes back without its notes keeps them, and takes the newer facts", held(store).CA1.talk_seconds === 99 && held(store).CA1.notes.tags[0] === "Qualified Lead" && held(store).CA1.transcript === "Caller: hello 1" && held(store).CA1.kept_from_copy === true, held(store).CA1);
  check("a form is never dropped either", !!held(store, "forms").F1);
  phone.calls = gone;

  // Too big for one answer.
  const tight = memoryStore(); phone.limit = 3; phone.asked.length = 0;
  const split = await go(tight);
  check("when one answer is too big the window is halved until it fits; nothing is lost", split.backup.ok && same(Object.keys(held(tight)).sort(), Object.keys(phone.calls).sort()) && phone.asked.filter((a) => a.path === "/backup-feed").length > 3, split.backup);
  phone.limit = Infinity;

  // The deep run.
  phone.calls.OLD = { client: "Linked Sparky", started: iso(40 * D) };
  const deepStore = memoryStore(); phone.asked.length = 0;
  await go(deepStore);
  check("the usual run does not reach a 40 day old call", !held(deepStore).OLD);
  await go(deepStore, { deep: true });
  check("the deep run looks back 45 days, and has the phone side check 14", !!held(deepStore).OLD && phone.asked.some((a) => a.path === "/safety-check" && a.q.hours === "336") && phone.asked.some((a) => a.path === "/backup-feed" && +a.q.hours >= 45 * 24), phone.asked.map((a) => a.q.hours));
  delete phone.calls.OLD;

  // The window starts on a day boundary.
  phone.asked.length = 0; await go(memoryStore());
  const w = phone.asked.find((a) => a.path === "/backup-feed").q;
  check("the window starts at midnight UTC and ends after now, so no day is copied in part", new Date(Date.parse(w.before) - +w.hours * H).toISOString().endsWith("T00:00:00.000Z") && Date.parse(w.before) - +w.hours * H <= T0 - 72 * H && Date.parse(w.before) > T0 && Number.isInteger(+w.hours), w);

  // ---- when the store misbehaves
  const hurt = memoryStore(); await go(hurt);
  const before = hurt.files.get("calls/2026-12-22.json");
  phone.calls.CA0.talk_seconds = 500; hurt.fail.read = "calls/2026-12-22";
  const f1 = await go(hurt, { now: T0 + 1 * H }), f2 = await go(hurt, { now: T0 + 2 * H });
  check("a day file that cannot be read is left exactly as it is, and the copy counts as failed", hurt.files.get("calls/2026-12-22.json") === before && f1.backup.ok === false && f1.backup.fails === 1 && f2.backup.fails === 2, [f1.backup, f2.backup]);
  check("two failed hours: no email yet", mails.length === 0);
  const quiet = await go(hurt, { now: T0 + 2 * H + 15 * 60000, backup: false });
  check("a run in between that does not copy leaves the count alone", quiet.backup === undefined && JSON.parse(hurt.files.get("state.json")).backup.fails === 2);
  const f3 = await go(hurt, { now: T0 + 3 * H });
  check("three in a row: Joe is emailed, urgently, with the reason", f3.backup.fails === 3 && same(f3.emailed, ["backup_failed"]) && mails.length === 1 && mails[0].subject === "LeadHive calls: needs you now" && /NEEDS YOU NOW\n- The second copy of your calls has not updated for 3 tries in a row \(could not read calls\/2026-12-22\.json\)/.test(mails[0].text), mails[0]);
  check("the email goes to the alert address, from the portal's sender, with the Resend key", same(mails[0].to, ["joe@example.test"]) && mails[0].from === "LeadHive <portal@example.test>" && mails[0].auth === "Bearer re_test");
  phone.asked.length = 0;
  const between = await go(hurt, { now: T0 + 3 * H + 15 * 60000, backup: false });
  check("the runs in between still count it as open, tell the phone side the copy is not ok, and do not email again", mails.length === 1 && between.problems.some((p) => p.code === "backup_failed") && phone.asked[0].q.backup_ok === "0", [between, phone.asked[0].q]);
  hurt.fail = {};
  const healed = await go(hurt, { now: T0 + 4 * H });
  check("once it works again the missed change is copied", healed.backup.ok && held(hurt).CA0.talk_seconds === 500);
  check("and Joe gets one \"back to normal\"", same(healed.emailed, ["all_clear"]) && mails.length === 2 && mails[1].subject === "LeadHive calls: back to normal");
  await go(hurt, { now: T0 + 5 * H });
  check("and then nothing more", mails.length === 2);
  phone.calls.CA0.talk_seconds = 0;

  const damaged = memoryStore(); await go(damaged);
  damaged.files.set("calls/2026-12-22.json", "{broken"); phone.calls.CA0.talk_seconds = 7;
  const d1 = await go(damaged, { now: T0 + H });
  check("a damaged day file is never written over", d1.backup.ok === false && damaged.files.get("calls/2026-12-22.json") === "{broken", d1.backup);
  phone.calls.CA0.talk_seconds = 0;

  const noSave = memoryStore(); noSave.fail.write = "calls/";
  const n1 = await go(noSave);
  check("a file that cannot be saved: the copy counts as failed and is not marked as done", n1.backup.ok === false && !Object.keys(JSON.parse(noSave.files.get("state.json")).hashes).some((k) => k.startsWith("calls/")) && !Object.keys(held(noSave)).length, n1.backup);
  noSave.fail = {};
  check("and the next run saves it", (await go(noSave, { now: T0 + H })).backup.written > 0 && Object.keys(held(noSave)).length === 13);

  // The store cannot be read at all.
  mails.length = 0; phone.asked.length = 0;
  const dead = memoryStore(); dead.fail.read = "state.json";
  const x1 = await go(dead, { now: Date.UTC(2026, 11, 22, 3, 20) });
  check("store unreadable: the phone side is still checked, nothing is written, and it is not 03:20's turn to email", x1.check.healthy === true && x1.backup === undefined && dead.files.size === 0 && mails.length === 0 && x1.problems[0].code === "backup_store", x1);
  const x2 = await go(dead, { now: Date.UTC(2026, 11, 22, 6, 5) });
  check("with no record of what was emailed, an urgent problem is emailed on the first run of the hour", same(x2.emailed, ["backup_store"]) && mails.length === 1 && /cannot be read \(/.test(mails[0].text), x2);
  await go(dead, { now: Date.UTC(2026, 11, 22, 6, 20) }); await go(dead, { now: Date.UTC(2026, 11, 22, 6, 35) }); await go(dead, { now: Date.UTC(2026, 11, 22, 6, 50) });
  check("and not again on the other runs of that hour", mails.length === 1);
  await go(dead, { now: Date.UTC(2026, 11, 22, 7, 5) });
  check("then once an hour while it lasts", mails.length === 2);

  // The store reads but will not save anything (full, or its permissions changed).
  mails.length = 0;
  const stuck = memoryStore(); await go(stuck, { now: Date.UTC(2026, 11, 22, 2, 5) });
  stuck.fail.write = ".json";
  const k1 = await go(stuck, { now: Date.UTC(2026, 11, 22, 3, 5) });
  check("nothing can be saved: urgent email on that very run, not after three tries", same(k1.emailed, ["backup_store"]) && mails.length === 1 && /cannot be saved/.test(mails[0].text), k1);
  await go(stuck, { now: Date.UTC(2026, 11, 22, 3, 20), backup: false }); await go(stuck, { now: Date.UTC(2026, 11, 22, 3, 35), backup: false });
  check("and it is not sent every 15 minutes", mails.length === 1);
  phone.problems = [{ code: "google_never", key: "google_never", level: "warn", text: "Google Ads has never collected the file." }];
  const k2 = await go(stuck, { now: Date.UTC(2026, 11, 22, 4, 5) });
  check("a lesser problem waits for the six-hourly slot while nothing can be noted", same(k2.emailed, ["backup_store"]) && mails.length === 2, k2);
  const k3 = await go(stuck, { now: Date.UTC(2026, 11, 22, 6, 5) });
  check("and goes out then", same(k3.emailed, ["google_never", "backup_store"]) && mails.length === 3, k3);
  phone.problems = []; stuck.fail = {};
  const k4 = await go(stuck, { now: Date.UTC(2026, 11, 22, 7, 5) });
  check("saving works again: the copy catches up, with no stale alarm", k4.backup.ok === true && !k4.problems.length && Object.keys(held(stuck)).length === 13, k4);

  // Its own notes file is damaged.
  mails.length = 0;
  const torn = memoryStore(); await go(torn);
  torn.files.set("state.json", "{broken");
  const t1 = await go(torn, { now: T0 + H });
  check("damaged notes file: it starts its notes again, keeps copying and raises no alarm", t1.state_reset === true && t1.backup.ok === true && !t1.problems.length && mails.length === 0 && JSON.parse(torn.files.get("state.json")).backup.fails === 0 && Object.keys(held(torn)).length === 13, t1);
  torn.files.set("state.json", "[1,2]");
  check("a notes file of the wrong shape is treated the same", (await go(torn, { now: T0 + 2 * H })).backup.ok === true && !Array.isArray(JSON.parse(torn.files.get("state.json"))));

  // ---- what the phone side finds
  mails.length = 0;
  const watch = memoryStore(); await go(watch);
  const P = (code, level, text, key) => ({ code, key: key || code, level, text });
  phone.problems = [P("low_balance", "urgent", "The Twilio balance is US$4.00. When it runs out, calls stop."), P("google_never", "warn", "Google Ads has never collected the file."), P("calls_refilled", "fixed", "2 calls were not saved properly. They have been put back.", "calls_refilled:aa,bb")];
  phone.refilled = 2;
  const w1 = await go(watch, { now: T0 + 15 * 60000, backup: false });
  check("problems are emailed at once, most urgent first, in plain words", same(w1.emailed, ["low_balance", "google_never", "calls_refilled"]) && mails.length === 1 && mails[0].subject === "LeadHive calls: needs you now"
    && /NEEDS YOU NOW\n- The Twilio balance is US\$4\.00[^]*TO CHECK\n- Google Ads has never collected the file\.[^]*ALREADY FIXED, FOR YOUR INFORMATION\n- 2 calls were not saved properly/.test(mails[0].text) && /Calls portal: http:\/\/127\.0\.0\.1:9\/portal\.html/.test(mails[0].text), mails[0]);
  check("the run reports how many calls the phone side put back", w1.check.refilled === 2 && w1.check.healthy === false);
  phone.problems = phone.problems.slice(0, 2); phone.refilled = 0;
  await go(watch, { now: T0 + 30 * 60000, backup: false }); await go(watch, { now: T0 + 23 * H, backup: false });
  check("the same problems are not emailed again inside a day", mails.length === 1);
  const w2 = await go(watch, { now: T0 + 24 * H + 16 * 60000, backup: false });
  check("after a day they are emailed again", same(w2.emailed, ["low_balance", "google_never"]) && mails.length === 2);
  phone.problems = [P("google_never", "warn", "Google Ads has never collected the file.")];
  await go(watch, { now: T0 + 25 * H, backup: false });
  check("one clears, one stays: no \"back to normal\" yet", mails.length === 2);
  phone.problems = [];
  const w3 = await go(watch, { now: T0 + 26 * H, backup: false });
  check("all clear: one \"back to normal\"", same(w3.emailed, ["all_clear"]) && mails.length === 3 && /clean again/.test(mails[2].text));
  await go(watch, { now: T0 + 27 * H, backup: false });
  check("and no more after that", mails.length === 3);

  phone.problems = [P("low_balance", "urgent", "The Twilio balance is US$4.00.")];
  const back = await go(watch, { now: T0 + 27 * H + 30 * 60000, backup: false });
  check("a problem that comes back after \"back to normal\" is emailed again, even inside a day", same(back.emailed, ["low_balance"]) && mails.length === 4, back);
  phone.problems = [];
  await go(watch, { now: T0 + 27 * H + 45 * 60000, backup: false });
  check("and clears again", mails.length === 5 && mails[4].subject === "LeadHive calls: back to normal");
  mails.length = 3;

  // Problems that often clear by themselves.
  phone.problems = [P("check_failed", "warn", "The google check could not run this time.", "check_failed:google"), P("calls_waiting", "warn", "3 calls are not saved here yet.")];
  const q1 = await go(watch, { now: T0 + 27 * H + 50 * 60000, backup: false }), q2 = await go(watch, { now: T0 + 27 * H + 52 * 60000, backup: false });
  check("a check that could not run, or calls still being put back: nothing on the first two runs", !q1.problems.length && !q2.problems.length && mails.length === 3, [q1, q2]);
  const q3 = await go(watch, { now: T0 + 27 * H + 54 * 60000, backup: false });
  check("the third run in a row is emailed", same(q3.emailed, ["check_failed", "calls_waiting"]) && mails.length === 4, q3);
  phone.problems = [];
  await go(watch, { now: T0 + 27 * H + 56 * 60000, backup: false });
  phone.problems = [P("check_failed", "warn", "The google check could not run this time.", "check_failed:google")];
  const q4 = await go(watch, { now: T0 + 27 * H + 58 * 60000, backup: false });
  check("the count starts again after a clean run", !q4.problems.length, q4);
  phone.problems = [];
  await go(watch, { now: T0 + 27 * H + 59 * 60000, backup: false });
  mails.length = 3;

  phone.problems = [P("calls_refilled", "fixed", "1 call was not saved properly. It has been put back.", "calls_refilled:cc")];
  const w4 = await go(watch, { now: T0 + 28 * H, backup: false });
  check("a fix on its own is emailed as a fix", mails.length === 4 && mails[3].subject === "LeadHive calls: missed calls put back" && w4.check.healthy === true);
  phone.problems = [];
  await go(watch, { now: T0 + 29 * H, backup: false });
  check("and is not followed by a \"back to normal\"", mails.length === 4);
  phone.problems = [P("notes_failed", "warn", "1 call has no AI notes.")];
  await go(watch, { now: T0 + 30 * H, backup: false });
  check("a warning on its own asks for a look, not an emergency", mails.length === 5 && mails[4].subject === "LeadHive calls: something to check");
  phone.problems = [];
  await go(watch, { now: T0 + 31 * H, backup: false });
  mails.length = 0;

  // ---- the phone side does not answer
  const silent = memoryStore(); await go(silent);
  phone.check = ["500", "ok"]; phone.asked.length = 0;
  const r1 = await go(silent, { now: T0 + H, backup: false });
  check("one bad answer then a good one: tried again, no alarm", r1.check.healthy === true && mails.length === 0 && phone.asked.length === 2, r1);
  phone.check = "throw";
  const r2 = await go(silent, { now: T0 + 2 * H });
  check("no answer at all: emailed at once as urgent, with what to do", same(r2.emailed, ["phone_side_silent"]) && mails.length === 1 && /The phone side did not answer its check \(it could not be reached\)[^]*calls to every tracking number are failing/.test(mails[0].text), r2);
  check("the copy is still refreshed on that run if its own address answers", r2.backup && r2.backup.ok === true);
  phone.check = "401"; phone.asked.length = 0;
  const r3 = await go(silent, { now: T0 + 3 * H, backup: false });
  check("a refused key is not retried, and is still an open problem", phone.asked.length === 1 && r3.problems[0].code === "phone_side_silent" && mails.length === 1, r3);
  phone.check = "ok";
  await go(silent, { now: T0 + 4 * H, backup: false });
  check("it answers again: back to normal", mails.length === 2 && mails[1].subject === "LeadHive calls: back to normal");
  phone.backup = "500";
  const r4 = await go(silent, { now: T0 + 5 * H });
  check("the copy feed failing counts against the copy, not the phone side", r4.check.healthy === true && r4.backup.ok === false && /answered 500/.test(r4.backup.error), r4);
  phone.backup = "ok"; mails.length = 0;

  // ---- the email cannot be sent
  const post = memoryStore(); await go(post);
  phone.problems = [P("low_balance", "urgent", "The Twilio balance is US$4.00.")];
  mailStatus = 500;
  const e1 = await go(post, { now: T0 + H, backup: false });
  check("the email service fails: said so, and not marked as told", e1.email_error === "Resend answered 500" && !e1.emailed && mails.length === 0, e1);
  mailStatus = 200;
  const e2 = await go(post, { now: T0 + 2 * H, backup: false });
  check("the next run sends it", same(e2.emailed, ["low_balance"]) && mails.length === 1);
  delete process.env.RESEND_API_KEY; delete process.env.LEADHIVE_ALERT_EMAIL; process.env.REPLY_TO_EMAIL = "reply@example.test";
  const fresh = memoryStore(); await go(fresh);
  const e3 = await go(fresh, { now: T0 + H, backup: false });
  check("no Resend key: it says so and carries on", /RESEND_API_KEY is not set/.test(e3.email_error) && e3.ok);
  setEnv();
  process.env.REPLY_TO_EMAIL = "reply@example.test";
  await go(fresh, { now: T0 + 2 * H, backup: false });
  check("with the key back, the alert address wins over the reply-to address", same(mails[mails.length - 1].to, ["joe@example.test"]), mails[mails.length - 1]);
  delete process.env.LEADHIVE_ALERT_EMAIL;
  const other = memoryStore(); await go(other); await go(other, { now: T0 + H, backup: false });
  check("no alert address set: the reply-to address gets it", same(mails[mails.length - 1].to, ["reply@example.test"]), mails[mails.length - 1]);
  setEnv(); delete process.env.REPLY_TO_EMAIL; phone.problems = []; mails.length = 0;

  // ---- slow reads on the phone side
  const slow = memoryStore(); phone.read_ms = 6400;
  const s1 = await go(slow);
  check("the saved calls are slow to read: a warning, long before anything breaks", same(s1.emailed, ["store_slow"]) && /took 6 seconds/.test(mails[0].text), s1);
  const s2 = await go(slow, { now: T0 + 15 * 60000, backup: false });
  check("it stays open on the runs in between", s2.problems.some((p) => p.code === "store_slow") && mails.length === 1);
  phone.read_ms = 12;
  await go(slow, { now: T0 + H });
  check("fast again: back to normal", mails.length === 2 && mails[1].subject === "LeadHive calls: back to normal");
  mails.length = 0;

  // ---- out of time while filing
  const rows = new Map([["A", { started: iso(0) }], ["B", { started: iso(2 * D) }]]), hashes = {}, part = memoryStore();
  const filed = await safety.fileCopy(part, { calls: rows, forms: new Map() }, hashes, T0, () => 1000);
  check("with no time left nothing is half done: files are left for the next run", filed.written === 0 && filed.left === 2 && part.files.size === 0 && !Object.keys(hashes).length, filed);
  let t = 9000;
  const some = await safety.fileCopy(part, { calls: rows, forms: new Map() }, hashes, T0, () => (t -= 6000) + 6000);
  check("when time runs short the newest day is filed first", some.written === 1 && some.left === 1 && part.files.has("calls/2026-12-22.json") && !part.files.has("calls/2026-12-20.json"), [...part.files.keys()]);

  // ---- the real store wrapper, against a pretend Supabase
  const real = safety.bucketStore(fakeSb);
  check("nothing saved yet reads as nothing", (await real.read("state.json")) === null);
  check("the bucket is made private the first time", same(bucket.log.filter((l) => l.startsWith("createBucket")), ['createBucket:{"public":false}']) && bucket.made === safety.BUCKET && bucket.public === false);
  await real.write("calls/2026-12-22.json", { calls: { A: { started: "x" } } });
  check("a file is saved as JSON, replacing the old one", bucket.log.some((l) => l.startsWith("upload:calls/2026-12-22.json:") && /"upsert":true/.test(l) && /application\/json/.test(l)) && same(await real.read("calls/2026-12-22.json"), { calls: { A: { started: "x" } } }));
  bucket.files.set("calls/2026-12-22.json.bak", "{}");
  check("a file with a longer name is not mistaken for it", (await real.read("calls/2026-12-2")) === null && (await real.read("calls/2026-12-22.json.ba")) === null);
  const throws = async (fn) => { try { await fn(); return ""; } catch (e) { return e.message; } };
  bucket.fail.download = "2026-12-22";
  check("a file that is there but will not download is an error, never \"empty\"", /could not read calls\/2026-12-22\.json/.test(await throws(() => real.read("calls/2026-12-22.json"))));
  bucket.fail = { list: true };
  check("if it cannot look in the bucket that is an error, never \"empty\"", /could not look in the backup store/.test(await throws(() => real.read("state.json"))));
  bucket.fail = { upload: "state" };
  check("a failed save is an error", /could not save state\.json/.test(await throws(() => real.write("state.json", {}))));
  bucket.fail = {}; bucket.files.set("broken.json", "{nope");
  check("a damaged file is an error", !!(await throws(() => real.read("broken.json"))));
  bucket.public = true;
  check("a bucket that has been made public is refused", /public; refusing/.test(await throws(() => safety.bucketStore(fakeSb).read("state.json"))));
  bucket.made = null; bucket.public = false; bucket.fail = { createBucket: true };
  check("if the bucket cannot be made it says so", /could not make the backup store: not allowed/.test(await throws(() => safety.bucketStore(fakeSb).read("state.json"))));
  bucket.fail = {};

  // ---- small parts
  const rich = { client: "Linked Sparky", started: iso(H), from: "+64215550001", matched: true, gclid: "G1", utm_source: "google", utm_campaign: "Blocked drain", landing: "/blocked-drains", conversion: true, talk_seconds: 80, recording: "https://x/RE1", notes: { summary: ["Booked"] } };
  const skeleton = { client: "Linked Sparky", started: iso(H), from: "+64215550001", matched: false, conversion: false, talk_seconds: 80, dial_status: "completed", recording: "", refilled: "whole", refilled_at: iso(0) };
  const merged = safety.mergeRecord(rich, skeleton);
  check("a call rebuilt from Twilio's log does not wipe the ad click, landing page, recording or notes the copy has", merged.matched === true && merged.gclid === "G1" && merged.utm_campaign === "Blocked drain" && merged.landing === "/blocked-drains" && merged.conversion === true && merged.recording === "https://x/RE1" && merged.notes.summary[0] === "Booked" && merged.refilled === "whole" && merged.dial_status === "completed" && merged.kept_from_copy === true, merged);
  check("a call whose first copy was only its ending takes everything from the fuller version", same(safety.mergeRecord({ started: iso(0), ended: iso(0), talk_seconds: 44 }, { ...skeleton, refilled: "start", matched: true, gclid: "G2" }).gclid, "G2"));
  check("an ordinary update changes what changed and marks nothing", same(safety.mergeRecord({ a: 1, tags: ["x"] }, { a: 2, tags: ["x", "y"] }), { a: 2, tags: ["x", "y"] }));
  check("a conversion that was taken out on purpose stays out", safety.mergeRecord(rich, { ...skeleton, conversion_dropped: true }).conversion === false);
  const hung = await throws(() => safety.within(new Promise(() => {}), 30, "reading x"));
  check("a request that hangs is given up on", hung === "reading x took too long" && (await safety.within(Promise.resolve(7), 30, "x")) === 7, hung);
  check("mergeRecord: nothing new keeps the old; nothing old takes the new", same(safety.mergeRecord({ a: 1 }, null), { a: 1 }) && same(safety.mergeRecord(undefined, { b: 2 }), { b: 2 }));
  check("rows that are not calls are ignored, not filed", (await safety.pullWindow(async () => ({ ok: true, calls: [null, { id: 5, data: {} }, { id: "ok", data: { started: "x" } }, { id: "nodata" }], forms: [] }), 1, iso(0))).calls.size === 1);
  check("a strange answer from the copy feed is an error", /something unexpected/.test(await throws(() => safety.pullWindow(async () => ({ ok: true, calls: "nope" }), 1, iso(0)))));

  // ---- the two functions
  bucket.made = null; bucket.files.clear();
  const sync = require(path.join(__dirname, "../netlify/functions/calls-sync.js"));
  const realFetch = global.fetch; global.fetch = fakeFetch;
  const noKey = await sync.handler({ httpMethod: "POST", headers: {}, body: '{"safety":true}' });
  const withKey = await sync.handler({ httpMethod: "POST", headers: { "x-leadhive-key": KEY }, body: '{"safety":true}' });
  check("the manual trigger needs the key", noKey.statusCode === 401 && withKey.statusCode === 200 && JSON.parse(withKey.body).backup.ok === true && bucket.files.has("state.json"), [noKey.statusCode, withKey.body]);
  mails.length = 0;
  const tested = await sync.handler({ httpMethod: "POST", headers: { "x-leadhive-key": KEY }, body: '{"safety":true,"test_email":true}' });
  check("a test email can be asked for: it says it is a test, and nothing else runs", tested.statusCode === 200 && JSON.parse(tested.body).ok === true && mails.length === 1 && /test/.test(mails[0].subject) && /only a test\. Nothing is wrong/.test(mails[0].text) && same(mails[0].to, ["joe@example.test"]), [tested.body, mails[0]]);
  check("the test email needs the key too", (await sync.handler({ httpMethod: "POST", headers: {}, body: '{"safety":true,"test_email":true}' })).statusCode === 401 && mails.length === 1);
  delete process.env.RESEND_API_KEY;
  const noMail = JSON.parse((await sync.handler({ httpMethod: "POST", headers: { "x-leadhive-key": KEY }, body: '{"safety":true,"test_email":true}' })).body);
  check("with no Resend key the test says exactly that", noMail.ok === false && /RESEND_API_KEY is not set/.test(noMail.reason), noMail);
  setEnv();
  phone.check = "throw"; phone.backup = "500"; bucket.fail = { list: true };
  const timer = require(path.join(__dirname, "../netlify/functions/calls-safety.js"));
  const ran = await timer.handler();
  check("the timer never throws, even with everything broken", ran.statusCode === 200);
  global.fetch = realFetch;

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error("The checks stopped early:", e); process.exit(1); });
