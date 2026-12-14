#!/usr/bin/env python3
"""JoeyMade story time pt 1 (v3): captions over the tight cut, Joe's real leads sheet, story-time tag + part 2 tease."""
import json, html
W, H, FPS = 1080, 1920, 30
TOTAL = (sum(b - a for _, a, b in json.load(open("edl.json"))["EDL"]) + 1) / 30
esc = lambda s: html.escape(s, quote=True)
def T(x): return f"{x:.3f}"
# Caption text = lines.txt (hand-set, literal wording). Timings come from the ASR of the cut, aligned word-by-word with difflib.
import difflib, re
NUM = {"thirty": "30", "twelve": "12", "five": "5", "two": "2"}
norm = lambda w: NUM.get(re.sub(r"[^a-z0-9*']", "", w.lower()), re.sub(r"[^a-z0-9*']", "", w.lower()))
raw = json.load(open("words.json"))
LINES = [l.strip() for l in open("lines.txt") if l.strip()]
toks = [w for ln in LINES for w in ln.split()]
A, B = [norm(w) for w, _ in raw], [norm(w) for w in toks]
tm = [None] * len(toks)
for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, A, B, autojunk=False).get_opcodes():
    if op == "equal":
        for k in range(j2 - j1): tm[j1 + k] = raw[i1 + k][1]
    elif op == "replace":
        print("  ~", " ".join(w for w, _ in raw[i1:i2]), "=>", " ".join(toks[j1:j2]))
        for k in range(j2 - j1): tm[j1 + k] = raw[i1 + min(k * (i2 - i1) // (j2 - j1), i2 - i1 - 1)][1]
    elif op == "insert": print("  +", " ".join(toks[j1:j2]))
    elif op == "delete": print("  -", " ".join(w for w, _ in raw[i1:i2]))
for k in range(len(tm)):   # inserted tokens: interpolate between neighbours
    if tm[k] is None:
        p = next(tm[q] for q in range(k - 1, -1, -1) if tm[q] is not None); n = next((tm[q] for q in range(k + 1, len(tm)) if tm[q] is not None), p + 0.3)
        tm[k] = (p + n) / 2
words = [dict(text=w, t=round(max(t, 0.05), 3)) for w, t in zip(toks, tm)]
chunks, k = [], 0
for ln in LINES:
    n = len(ln.split()); chunks.append(words[k:k + n]); k += n
def wt(text, after=0.0):
    return next(w["t"] for w in words if w["t"] > after and norm(w["text"]) == norm(text))
SUB = []
for ci, c in enumerate(chunks):
    s0 = c[0]["t"] - 0.04; nx = chunks[ci + 1][0]["t"] - 0.04 if ci + 1 < len(chunks) else TOTAL
    SUB.append((max(0, s0), min(nx, c[-1]["t"] + 0.8) if ci + 1 < len(chunks) else TOTAL, c))
over, js = [], []
over.append('<div class="tag" id="tag">📖 STORY TIME · PART 1</div>')
js.append('tl.set("#tag", { opacity: 0, y: -40, scale: 0.8 }, 0);')
js.append('tl.to("#tag", { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: "back.out(2.4)" }, 0.15);')
js.append('tl.to("#tag", { opacity: 0, y: -30, duration: 0.25, ease: "power2.in" }, 5.9);')
tp = next(w["t"] for w in words if w["text"] == "Part")
over.append('<div class="tag big" id="p2">PART 2 COMING 👀</div>')
js.append('tl.set("#p2", { opacity: 0, scale: 0.5 }, 0);')
js.append(f'tl.to("#p2", {{ opacity: 1, scale: 1, duration: 0.3, ease: "back.out(3)" }}, {T(tp - 0.1)});')
# ---------- lead spreadsheet: shows the "12 leads" are leads Joe collected himself, not tradies ----------
# Joe's real first 12 leads (his LEADS sheet): issue, estimated job value, call status
LEADS = [("Toilet seat bolt loose", "$250", "A"), ("Leak coming through wall", "$800", "W"), ("Leak under kitchen sink", "$400", "C"),
         ("Shower box replacement", "$2,000", "C"), ("Leak under sink, urgent", "$500", "A"), ("Waste disposal blocked", "$210", "C"),
         ("Hot water not working", "$350", "W"), ("Laundry tap replacement", "$250", "W"), ("Burst pipe in front yard", "$500", "W"),
         ("Under-house leak", "Unsure", "A"), ("Gas fitter, back of oven", "$350", "A"), ("Leak under lounge", "$800", "A")]
ST = {"A": ("Answered", "ans"), "W": ("Web enquiry", "web"), "C": ("Called back", "cb")}
cells = "".join(f'<div class="row" id="r{i}"><span class="rn">{i + 1}</span><span class="rj">{esc(j)}</span><span class="rc">{esc(c)}</span>'
                f'<span class="rs"><i class="chip {ST[st][1]}">{ST[st][0]}</i></span></div>' for i, (j, c, st) in enumerate(LEADS))
hd = '<span class="rn">#</span><span class="rj">Issue</span><span class="rc">Est.</span><span class="rs">Status</span>'
over.append(f'''<div class="sheet" id="sheet">
  <div class="shead"><span class="sic">▦</span>LEADS · Christchurch plumbing<span class="badge" id="cnt">0 LEADS</span></div>
  <div class="cols">{hd}{hd}</div>
  <div class="sgrid">{cells}</div>
</div>''')
over.append('<div class="pill" id="perday">📈 1 a day</div>')
over.append('<div class="pill money" id="worth">≈ $6,410 of work</div>')
js.append('tl.set("#sheet", { opacity: 0, y: -40, scale: 0.85 }, 0); tl.set("#perday, #worth", { opacity: 0, scale: 0.5 }, 0);')
for i in range(12): js.append(f'tl.set("#r{i}", {{ opacity: 0, x: -24 }}, 0);')
def row_in(i, t):
    js.append(f'tl.to("#r{i}", {{ opacity: 1, x: 0, duration: 0.16, ease: "power2.out" }}, {T(t)});')
    js.append(f'tl.set("#cnt", {{ textContent: "{i + 1} LEAD{"S" if i else ""}" }}, {T(t)});')
    js.append(f'tl.fromTo("#r{i}", {{ backgroundColor: "rgba(34,197,94,.35)" }}, {{ backgroundColor: "rgba(34,197,94,0)", duration: 0.5, immediateRender: false }}, {T(t)});')
def sheet_in(a): js.append(f'tl.to("#sheet", {{ opacity: 1, y: 0, scale: 1, duration: 0.3, ease: "back.out(2)" }}, {T(a)});')
def sheet_out(b): js.append(f'tl.to("#sheet", {{ opacity: 0, y: -30, scale: 0.92, duration: 0.2, ease: "power2.in" }}, {T(b - 0.2)});')
def bump(t): js.append(f'tl.to("#cnt", {{ scale: 1.25, duration: 0.14, yoyo: true, repeat: 1, ease: "power1.inOut" }}, {T(t)});')
def pill(sel, a, b):
    js.append(f'tl.to("{sel}", {{ opacity: 1, scale: 1, duration: 0.25, ease: "back.out(3)" }}, {T(a)});')
    js.append(f'tl.to("{sel}", {{ opacity: 0, duration: 0.15 }}, {T(b)});')
# 1) "I'd write down what the lead was" -> "the list started to grow" -> "one a day"
t_id = wt("I'd"); sheet_in(t_id - 0.15)
for i, w in enumerate(("write", "lead", "was.")): row_in(i, wt(w, t_id - 0.01))
t_l = wt("list", t_id)
for i, w in zip(range(3, 7), ("list", "started", "to", "grow.")): row_in(i, wt(w, t_l - 0.01))
t_one = wt("one", t_l); t_day = wt("day.", t_one); pill("#perday", t_one - 0.05, t_day + 0.45); sheet_out(t_day + 0.7)
# 2) "And I had about 12 leads at that stage"
t_12 = wt("12"); t_had = wt("had", t_12 - 1.0); sheet_in(t_had - 0.3)
for i in range(7, 12): row_in(i, t_had + (t_12 - t_had) * (i - 7) / 5)
bump(t_12 + 0.05); t_st = wt("stage", t_12); pill("#worth", t_12 + 0.2, t_st + 0.65); sheet_out(t_st + 0.85)
# 3) "the exact same as when I had 12 leads"
t_12b = wt("12", t_st); sheet_in(t_12b - 0.55); bump(t_12b); bump(t_12b + 0.3); sheet_out(t_12b + 0.75)
for gi, (s, e, c) in enumerate(SUB):
    over.append(f'<div class="sub" id="s{gi}"><p>{esc(" ".join(w["text"] for w in c))}</p></div>')
    js.append(f'tl.set("#s{gi}", {{ opacity: 0 }}, 0); tl.set("#s{gi}", {{ opacity: 1 }}, {T(s)}); tl.set("#s{gi}", {{ opacity: 0 }}, {T(e)});')
js.append(f'tl.set({{}}, {{}}, {T(TOTAL)});')
css = f"""
* {{ margin:0; padding:0; box-sizing:border-box; }}
html, body {{ width:{W}px; height:{H}px; overflow:hidden; background:transparent; }}
#root {{ position:relative; width:100%; height:100%; overflow:hidden; background:transparent; font-family:'Montserrat', sans-serif; }}
.tag {{ position:absolute; top:150px; left:0; right:0; margin:auto; width:max-content; font-weight:900; font-size:44px; letter-spacing:2px; color:#000;
  background:#fff; border:6px solid #000; border-radius:999px; padding:12px 36px; box-shadow:0 10px 0 #000; opacity:0; }}
.tag.big {{ font-size:60px; top:170px; }}
.sheet {{ position:absolute; top:40px; left:0; right:0; margin:auto; width:1020px; background:#fff; border:5px solid #000; border-radius:22px; overflow:hidden;
  box-shadow:0 10px 0 #000, 0 18px 40px rgba(0,0,0,.3); opacity:0; }}
.shead {{ position:relative; display:flex; align-items:center; gap:12px; background:#188038; color:#fff; font-weight:900; font-size:28px; padding:10px 18px; }}
.sic {{ font-size:28px; }}
.badge {{ position:absolute; right:12px; top:6px; display:inline-block; background:#fff; color:#188038; border:4px solid #000; border-radius:999px; padding:2px 18px; font-size:28px; }}
.cols, .row {{ display:grid; grid-template-columns:30px 1fr 70px 112px; }}
.cols {{ grid-template-columns:30px 1fr 70px 112px 30px 1fr 70px 112px; background:#f1f3f4; border-bottom:2px solid #dadce0; font-weight:800; font-size:15px; color:#5f6368; }}
.cols span, .row span {{ padding:3px 6px; border-right:1px solid #dadce0; white-space:nowrap; overflow:hidden; }}
.sgrid {{ display:grid; grid-template-columns:1fr 1fr; grid-auto-flow:column; grid-template-rows:repeat(6, 33px); }}
.row {{ font-size:17px; font-weight:700; color:#202124; border-bottom:1px solid #e8eaed; align-items:center; height:33px; }}
.row span {{ line-height:26px; }}
.row .rn, .cols .rn {{ color:#5f6368; text-align:center; background:#f8f9fa; }}
.row .rc {{ font-weight:800; color:#188038; text-align:right; }}
.chip {{ display:inline-block; font-style:normal; font-size:12px; font-weight:800; line-height:20px; padding:0 8px; border-radius:999px; }}
.chip.ans {{ background:#188038; color:#fff; }} .chip.web {{ background:#e8eaed; color:#202124; }} .chip.cb {{ background:#d93025; color:#fff; }}
.pill {{ position:absolute; top:334px; left:30px; font-weight:900; font-size:40px; color:#fff; background:#7c3aed; border:5px solid #000; border-radius:999px; padding:6px 26px; box-shadow:0 6px 0 #000; opacity:0; }}
.pill.money {{ background:#188038; }}
.sub {{ position:absolute; left:40px; right:40px; top:1190px; height:160px; display:flex; align-items:center; justify-content:center; opacity:0; }}
.sub p {{ font-weight:900; font-size:66px; line-height:1.12; color:#fff; text-align:center; white-space:nowrap; -webkit-text-stroke:11px #000; paint-order:stroke fill; }}
"""
open("index.html", "w").write(f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={W}, height={H}" />
    <title>JoeyMade story time part 1 captions</title>
    <script src="assets/vendor/gsap.min.js"></script>
    <style>{css}</style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-width="{W}" data-height="{H}" data-duration="{T(TOTAL)}">
{chr(10).join('      ' + o for o in over)}
    </div>
    <script>
      const tl = gsap.timeline({{ paused: true }});
{chr(10).join('      ' + l for l in js)}
      window.__timelines["main"] = tl;
      tl.seek(0);
    </script>
  </body>
</html>
""")
def st(x):
    ms = int(round(x * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s_, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s_:02d},{ms:03d}"
open("captions.srt", "w").write("\n".join(f"{k + 1}\n{st(s)} --> {st(e)}\n{' '.join(w['text'] for w in c)}\n" for k, (s, e, c) in enumerate(SUB)))
open("transcript.txt", "w").write(" ".join(w["text"] for w in words) + "\n")
for s, e, c in SUB: print(f"{s:5.2f} [{len(' '.join(w['text'] for w in c)):2d}] {' '.join(w['text'] for w in c)}")
