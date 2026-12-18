#!/usr/bin/env python3
"""LeadHive per-client lead list: Nimbata call export (+ optional web leads) -> annotated HTML.

Two steps, so every client goes through the same pipeline:

  skeleton   Read the Nimbata CSV (and optional web-leads JSON) and write an annotations file.
             One entry per caller, prefilled from Nimbata's own call notes. Callers who were never
             answered are marked "missed" automatically; everyone else is marked "REVIEW".
  render     Read the CSV plus the reviewed annotations file and write the HTML.
             Print it to PDF with topdf.js.

Rules baked in (Joe, 18 Dec 2026):
  * Missed calls count as leads, and so do calls that connected but captured nothing about the job
    ("No detail captured"). Both get a nominal value because the job is unknown.
  * Anyone who rang more than once is one lead, tagged "Called twice / 3 times" with the
    answered vs missed split.

Customer data (CSVs, annotations, PDFs) must stay out of the repo; this folder is code only.
"""
import argparse, base64, csv, html, json, re, sys
from collections import defaultdict
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

# key: (label, pill class, counts as a lead)
STATUS = {
    "arranged": ("Visit / callback arranged", "g", True),
    "won": ("Job likely won", "g", True),
    "message": ("Left a message, callback needed", "b", True),
    "web": ("Web enquiry emailed", "b", True),
    "quoted": ("Quoted or visit offered, caller deciding", "a", True),
    "lost": ("Turned away: team not available", "r", True),
    "missed": ("Missed call", "m", True),
    "notjob": ("Not a job for this trade", "x", False),
    "nodetail": ("Connected, no detail captured", "x", True),
}
MISS_LO, MISS_HI = 110, 250  # nominal value of a missed or no-detail call: one call-out minimum up to a small job


def local(n):
    m = re.match(r"\+(?:64|61)\s+(.*)", n or "")
    return "0" + m.group(1) if m else (n or "")


def digits(n):
    return re.sub(r"\D", "", local(n))


def read_calls(path):
    groups = defaultdict(list)
    with open(path, newline="", encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            dt = datetime.strptime(f"{r['Date']} {r['Time']}", "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc)
            notes = [re.sub(r"^\s*[-•]\s*", "", ln).strip() for ln in (r.get("Notes") or "").splitlines() if ln.strip()]
            groups[r["Caller (formatted)"]].append(
                dict(dt=dt, answered=r["Outcome"] == "ANSWERED", name=(r.get("Caller Name") or "").strip(), notes=notes))
    return groups


def cmd_skeleton(a):
    groups = read_calls(a.csv)
    web = json.load(open(a.web, encoding="utf-8")) if a.web else []
    left = list(web)
    out = []
    for num, calls in sorted(groups.items(), key=lambda kv: min(c["dt"] for c in kv[1])):
        calls.sort(key=lambda c: c["dt"])
        answered = sum(c["answered"] for c in calls)
        note = " ".join(n for c in calls for n in c["notes"])
        status = "missed" if not answered else ("REVIEW" if note else "nodetail")
        e = dict(nums=[num], name=next((c["name"] for c in calls if c["name"]), ""), area="",
                 status=status, note=note,
                 low=MISS_LO if status in ("missed", "nodetail") else 0,
                 high=MISS_HI if status in ("missed", "nodetail") else 0, web=None,
                 _info=f"{len(calls)} call(s), {answered} answered, first {calls[0]['dt']:%Y-%m-%d %H:%M} UTC")
        for w in left:
            if digits(w["number"]) == digits(num):
                e["web"] = w
                left.remove(w)
                break
        out.append(e)
    for w in left:
        out.append(dict(nums=[], name=w.get("name", ""), area=w.get("area", ""), status="web", note=w.get("note", ""),
                        low=w.get("low", 0), high=w.get("high", 0), web=w, _info="web form only"))
    json.dump(out, open(a.out, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    todo = sum(e["status"] == "REVIEW" for e in out)
    print(f"wrote {a.out}: {len(out)} entries, {todo} to review (status REVIEW), {sum(e['status'] == 'missed' for e in out)} auto-marked missed, {sum(e['status'] == 'nodetail' for e in out)} auto-marked no detail")
    print("status keys:", ", ".join(STATUS))
    print("merge callers who are the same person by listing both numbers in nums; add low/high job value (ex GST) where a job is real")


def money(lo, hi):
    return "–" if not hi else (f"${lo:,}–${hi:,}" if lo != hi else f"${hi:,}")


def cmd_render(a):
    tz = ZoneInfo(a.tz)
    groups = read_calls(a.csv)
    L = json.load(open(a.annotations, encoding="utf-8"))
    problems = []
    covered = set()
    for e in L:
        if e["status"] not in STATUS:
            problems.append(f"bad status {e['status']!r} for {e.get('nums') or e.get('name')}")
        covered.update(e["nums"])
    missing = [n for n in groups if n not in covered]
    extra = [n for n in covered if n not in groups]
    if missing:
        problems.append(f"callers in the CSV with no annotation: {missing}")
    if extra:
        problems.append(f"annotation numbers not in the CSV: {extra}")
    if problems:
        sys.exit("FIX BEFORE RENDERING:\n  " + "\n  ".join(problems))

    for e in L:
        times, calls, answered = [], 0, 0
        for n in e["nums"]:
            for c in groups[n]:
                times.append(c["dt"]); calls += 1; answered += c["answered"]
        if e.get("web"):
            times.append(datetime.strptime(e["web"]["utc"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc))
        e["when"], e["calls"], e["answered"], e["missed_calls"] = min(times), calls, answered, calls - answered
        e["missed_times"] = sorted(c["dt"] for n in e["nums"] for c in groups[n] if not c["answered"])
        typed = bool(e.get("web")) and e["web"].get("source") == "typed by Joe"   # a number Joe listed in an email, not a form
        e["source"] = ("Call (listed in email)" if e["nums"] else "Listed in email") if typed else (
            "Web + call" if e.get("web") and e["nums"] else ("Web form" if e.get("web") else "Call"))
        e["number"] = e["web"]["number"] if e.get("web") else (local(e["nums"][0]) if e["nums"] else "")
    L.sort(key=lambda e: e["when"])

    gen = [e for e in L if STATUS[e["status"]][2]]
    lost = [e for e in L if e["status"] == "lost"]
    missed_leads = [e for e in L if e["status"] == "missed"]
    nodetail_leads = [e for e in L if e["status"] == "nodetail"]
    rep = [e for e in gen if e["calls"] > 1]
    missed_total = sum(e["missed_calls"] for e in gen)  # spam / wrong numbers (notjob) are not counted
    web_n = sum(1 for e in L if e.get("web") and e["web"].get("source") != "typed by Joe")
    total_rows = sum(len(v) for v in groups.values())
    tot = lambda es: (sum(e.get("low", 0) for e in es), sum(e.get("high", 0) for e in es))
    g_lo, g_hi = tot(gen)
    l_lo, l_hi = tot(lost)
    print(f"{len(L)} enquiries ({total_rows} calls, {web_n} web), {len(gen)} leads incl {len(missed_leads)} missed-only and {len(nodetail_leads)} no-detail, "
          f"value {g_lo}-{g_hi}, turned away {len(lost)} {l_lo}-{l_hi}, called more than once {len(rep)}, missed calls {missed_total}")

    def nz(dt):
        n = dt.astimezone(tz)
        return n.strftime("%a %-d %b %Y"), n.strftime("%-I:%M%p").lower()

    first_d, last_d = nz(L[0]["when"])[0], nz(L[-1]["when"])[0]
    rows = []
    for i, e in enumerate(L, 1):
        d, t = nz(e["when"])
        who = html.escape(e.get("name") or "") or "<span class='muted'>Name not given</span>"
        area = f"<br><span class='muted'>{html.escape(e['area'])}</span>" if e.get("area") else ""
        touches = ""
        if e["calls"] > 1:
            word = {2: "twice", 3: "3 times"}.get(e["calls"], f"{e['calls']} times")
            split = f"{e['answered']} answered, {e['missed_calls']} missed" if e["missed_calls"] else "all answered"
            touches = f"<br><span class='rep'>Called {word}</span><br><span class='muted'>{split}</span>"
        elif e["calls"] == 1 and e["missed_calls"]:
            touches = "<br><span class='muted'>1 call, missed</span>"
        label, pill, _ = STATUS[e["status"]]
        label = e.get("label") or label  # optional per-entry wording, e.g. "Turned away: small jobs no longer taken"
        rows.append(f"""<tr><td class='n'>{i}</td><td class='dt'>{d}<br><span class='muted'>{t}</span></td>
<td>{e['source']}{touches}</td><td>{who}<br>{html.escape(e['number'])}{area}</td>
<td class='note'>{html.escape(e.get('note', ''))}</td><td><span class='pill {pill}'>{label}</span></td>
<td class='val'>{money(e.get('low', 0), e.get('high', 0)) if STATUS[e['status']][2] else '–'}</td></tr>""")

    # ---- missed-calls call-back list ----
    ml = [e for e in gen if e["missed_times"] or e["status"] == "missed"]
    # "never reached": no answered call, or a voicemail greeting that Nimbata logged as answered
    reached_of = lambda e: e["status"] != "missed" and e["answered"] > 0
    ml.sort(key=lambda e: (reached_of(e), e["when"]))  # never reached first, then oldest first
    unreached = [e for e in ml if not reached_of(e)]
    vm_only = [e for e in ml if not e["missed_times"]]
    mrows = []
    for e in ml:
        if e["missed_times"]:
            stamps = {}
            for t in e["missed_times"]:
                k = f"{nz(t)[0]}, {nz(t)[1]}"
                stamps[k] = stamps.get(k, 0) + 1
            when = "<br>".join(k + (f" ×{n}" if n > 1 else "") for k, n in stamps.items())
        else:
            when = f"{nz(e['when'])[0]}, {nz(e['when'])[1]}"
        if not e["missed_times"]:
            what = "Went to the voicemail greeting and left no message"
        elif e["answered"] == 0:
            what = "Rang once, not answered" if e["calls"] == 1 else f"Rang {'twice' if e['calls'] == 2 else str(e['calls']) + ' times'}, none answered"
        else:
            what = f"{e['missed_calls']} of {e['calls']} calls missed, {e['answered']} answered"
        reached = reached_of(e)
        pill = "<span class='pill g'>Reached</span>" if reached else "<span class='pill r'>Not reached</span>"
        who = html.escape(e.get("name") or "") or "<span class='muted'>Name not given</span>"
        mrows.append(f"""<tr><td>{when}</td><td>{who}<br>{html.escape(e['number'])}</td><td>{what}</td>
<td class='note'>{html.escape(e.get('note', '')) if reached else ''}</td><td>{pill}</td></tr>""")
    missed_section = ""
    if mrows:
        missed_section = f"""<div style='break-before:page'></div>
<h2>Missed calls: call-back list</h2>
<div class='sub' style='margin-bottom:8px'>{missed_total} unanswered calls plus {len(vm_only)} that went to voicemail with no message, from {len(ml)} callers. {len(unreached)} were never reached. Ring those first.</div>
<table class='mt'><thead><tr><th>Missed at</th><th>Contact</th><th>What happened</th><th>Job, where they were reached on another call</th><th>Status</th></tr></thead>
<tbody>{''.join(mrows)}</tbody></table>"""

    logo = base64.b64encode(open(a.logo, "rb").read()).decode() if a.logo else ""
    logo_tag = f"<img src='data:image/jpeg;base64,{logo}' alt='LeadHive'>" if logo else ""
    prepared = datetime.now(tz).strftime("%-d %B %Y")
    rates = a.rates or "the rates quoted to callers on these calls and typical local prices for the job described"
    doc = f"""<!doctype html><html><head><meta charset='utf-8'><title>{html.escape(a.client)}: every lead</title>
<style>
@page {{ size: A4 landscape; margin: 12mm 11mm 14mm 11mm; }}
* {{ box-sizing: border-box; }}
body {{ font-family: -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; color:#1B2A4A; font-size:8.4pt; line-height:1.3; margin:0; }}
.head {{ display:flex; align-items:center; justify-content:space-between; border-bottom:3px solid #C9A227; padding-bottom:8px; margin-bottom:10px; }}
.head img {{ height:42px; }}
h1 {{ font-size:17pt; margin:0 0 2px 0; }}
h2 {{ font-size:14pt; margin:0 0 3px 0; color:#1B2A4A; }}
.sub {{ color:#5b6678; font-size:9pt; }}
.stats {{ display:flex; gap:8px; margin:8px 0 10px 0; }}
.stat {{ flex:1; background:#F4F1E6; border-left:4px solid #C9A227; padding:7px 9px; border-radius:3px; }}
.stat b {{ display:block; font-size:15pt; }}
.stat span {{ color:#5b6678; font-size:8pt; }}
table {{ width:100%; border-collapse:collapse; }}
thead {{ display:table-header-group; }}
th {{ background:#1B2A4A; color:#fff; text-align:left; font-size:8pt; padding:5px 6px; }}
td {{ padding:2.6px 6px; vertical-align:top; border-bottom:1px solid #e3dfd0; }}
tr {{ break-inside:avoid; }}
tbody tr:nth-child(even) td {{ background:#fbfaf5; }}
td.n {{ color:#8a93a3; width:18px; }} td.dt {{ white-space:nowrap; width:78px; }} td.note {{ width:42%; }}
td.val {{ white-space:nowrap; font-weight:700; text-align:right; width:78px; }}
.muted {{ color:#7b8496; }}
.pill {{ display:inline-block; padding:2px 7px; border-radius:10px; font-size:7.6pt; font-weight:600; }}
.pill.g {{ background:#dff3e4; color:#1d6b35; }} .pill.b {{ background:#e1ecfb; color:#1f4f9a; }}
.pill.a {{ background:#fdf0cf; color:#8a6300; }} .pill.r {{ background:#fbe0dd; color:#a02a1c; }}
.pill.x {{ background:#ececec; color:#555; }} .pill.m {{ background:#fde5d0; color:#8f4300; }}
.rep {{ display:inline-block; margin-top:2px; padding:1px 6px; border-radius:8px; background:#C9A227; color:#1B2A4A; font-weight:700; font-size:7.6pt; }}
.mt td.note {{ width:38%; }} .mt td:nth-child(2) {{ white-space:nowrap; }}
.foot {{ margin-top:10px; color:#5b6678; font-size:7.6pt; line-height:1.45; break-inside:avoid; }}
.foot b {{ color:#1B2A4A; }}
</style></head><body>
<div class='head'><div><h1>{html.escape(a.client)}: every lead, {html.escape(a.campaign)} campaign</h1>
<div class='sub'>{first_d} to {last_d} · all times {html.escape(a.tz_label)} · prepared {prepared}</div></div>{logo_tag}</div>
<div class='stats'>
<div class='stat'><b>{len(L)}</b><span>separate enquiries ({total_rows} calls and {web_n} web forms, repeat contacts merged)</span></div>
<div class='stat'><b>{len(gen)}</b><span>leads, counting {len(missed_leads)} missed calls and {len(nodetail_leads)} calls with no detail captured</span></div>
<div class='stat'><b>{money(g_lo, g_hi)}</b><span>rough value of those {len(gen)} leads, ex GST</span></div>
<div class='stat'><b>{len(rep)}</b><span>people called more than once ({missed_total} missed calls across the list)</span></div>
<div class='stat'><b>{len(lost)}</b><span>turned away because the team was booked or away, about {money(l_lo, l_hi)}</span></div>
</div>
<table><thead><tr><th>#</th><th>When</th><th>Source</th><th>Contact</th><th>What they wanted and what happened</th><th>Outcome</th><th style='text-align:right'>Rough job value</th></tr></thead>
<tbody>{''.join(rows)}</tbody></table>
<div class='foot'>
<b>How to read the value column.</b> Rough estimates only, not quotes, based on {html.escape(rates)}. Figures are ex GST. They show what a job could be worth if won, not that it was won or lost, except where the table says the job likely went ahead.<br>
<b>Missed calls count as leads.</b> Where the caller was not answered or reached voicemail and left no message, the lead is listed as a missed call and given a nominal ${MISS_LO}–${MISS_HI} (one call-out minimum up to a small job) because the job itself is unknown. Anyone who rang more than once is one lead, tagged with how many times they called and how many of those calls were missed.<br>
<b>Also counted:</b> calls that connected but where nothing about the job was captured (listed as "Connected, no detail captured"), with the same nominal value.<br>
<b>Not counted:</b> wrong numbers, spam or auto-dialer calls, and enquiries for another trade.<br>
<b>Sources.</b> Calls come from the Nimbata call-tracking export ({html.escape(a.campaign)} tracking numbers, {first_d} to {last_d}). {web_n} web enquiries were emailed to the client. Notes are built from automatic call transcripts, so names, street names and phone numbers may be misheard and should be checked before use.
</div>
{missed_section}
</body></html>"""
    open(a.out, "w", encoding="utf-8").write(doc)
    print("wrote", a.out)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("skeleton")
    s.add_argument("--csv", required=True); s.add_argument("--web"); s.add_argument("--out", required=True)
    r = sub.add_parser("render")
    r.add_argument("--csv", required=True); r.add_argument("--annotations", required=True)
    r.add_argument("--client", required=True); r.add_argument("--campaign", required=True)
    r.add_argument("--logo"); r.add_argument("--out", required=True)
    r.add_argument("--tz", default="Pacific/Auckland"); r.add_argument("--tz-label", default="New Zealand time")
    r.add_argument("--rates", help="sentence fragment describing what the value estimates are based on")
    a = p.parse_args()
    cmd_skeleton(a) if a.cmd == "skeleton" else cmd_render(a)


if __name__ == "__main__":
    main()
