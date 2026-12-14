#!/usr/bin/env python3
"""JoeyMade story time pt 1: plain captions over the tight cut (cut timeline). Small 'story time' tag + part 2 tease."""
import json, html
W, H, FPS = 1080, 1920, 30
TOTAL = 2116 / 30
esc = lambda s: html.escape(s, quote=True)
def T(x): return f"{x:.3f}"
FIX = {"Toey,": "Tui,", "were": "was", "keen.": "keen,", "plumber": "plumbing", "ads": "Ads", "thirty": "30", "twelve": "12",
       "had": None, "full": "full-time", "time": None, "come": "coming.", "in.": None}
words = []
raw = json.load(open("words.json"))
for k, (w, t) in enumerate(raw):
    nx = raw[k + 1][0] if k + 1 < len(raw) else ""
    if w == "were" and t < 9: w = "was"
    elif w == "plumber" and 25 < t < 26: w = "plumbing"
    elif w == "had" and 50 < t < 50.5: w = "have"
    elif w == "full" and nx == "time": w = "full-time"
    elif w == "time" and raw[k - 1][0] == "full": continue
    elif w == "come" and nx == "in.": w = "coming."
    elif w == "in." and raw[k - 1][0] == "come": continue
    elif w in ("thought,", "thought."): w = "thought"
    elif w == "It" and raw[k - 1][0] in ("thought,", "thought."): w = "it"
    elif w in ("Toey,", "keen.", "ads", "thirty", "twelve"): w = FIX[w]
    words.append(dict(text=w, t=round(max(t, 0.05), 3)))
LINES = [l.strip() for l in open("lines.txt") if l.strip()]
chunks, k = [], 0
for ln in LINES:
    n = len(ln.split()); c = words[k:k + n]
    assert " ".join(x["text"] for x in c) == ln, (ln, " ".join(x["text"] for x in c)); chunks.append(c); k += n
assert k == len(words), (k, len(words))
SUB = []
for ci, c in enumerate(chunks):
    s = c[0]["t"] - 0.04; nx = chunks[ci + 1][0]["t"] - 0.04 if ci + 1 < len(chunks) else TOTAL
    SUB.append((max(0, s), min(nx, c[-1]["t"] + 0.8) if ci + 1 < len(chunks) else TOTAL, c))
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
LEADS = [("Blocked drain", "Riccarton"), ("Leaking tap", "Papanui"), ("Hot water cylinder", "Halswell"), ("Burst pipe", "Sumner"),
         ("Toilet won't flush", "Hornby"), ("Blocked drain", "Rolleston"), ("Leak under sink", "Merivale"), ("Burst pipe", "Fendalton"),
         ("Shower leak", "Linwood"), ("No hot water", "Burnside"), ("Blocked toilet", "Avonhead"), ("Leaking roof pipe", "St Albans")]
cells = "".join(f'<div class="row" id="r{i}"><span class="rn">{i + 1}</span><span class="rj">{esc(j)}</span><span class="rs">{esc(sub)}</span></div>' for i, (j, sub) in enumerate(LEADS))
over.append(f'''<div class="sheet" id="sheet">
  <div class="shead"><span class="sic">▦</span>Christchurch plumbing leads<span class="badge" id="cnt">0 LEADS</span></div>
  <div class="cols"><span class="rn">#</span><span class="rj">Job</span><span class="rs">Suburb</span><span class="rn">#</span><span class="rj">Job</span><span class="rs">Suburb</span></div>
  <div class="sgrid">{cells}</div>
  <div class="perday" id="perday">📈 1 a day</div>
</div>''')
js.append('tl.set("#sheet", { opacity: 0, y: -40, scale: 0.85 }, 0); tl.set("#perday", { opacity: 0, scale: 0.5 }, 0);')
for i in range(12): js.append(f'tl.set("#r{i}", {{ opacity: 0, x: -24 }}, 0);')
def row_in(i, t):
    js.append(f'tl.to("#r{i}", {{ opacity: 1, x: 0, duration: 0.16, ease: "power2.out" }}, {T(t)});')
    js.append(f'tl.set("#cnt", {{ textContent: "{i + 1} LEAD{"S" if i else ""}" }}, {T(t)});')
    js.append(f'tl.fromTo("#r{i}", {{ backgroundColor: "rgba(34,197,94,.35)" }}, {{ backgroundColor: "rgba(34,197,94,0)", duration: 0.5, immediateRender: false }}, {T(t)});')
def sheet_in(a): js.append(f'tl.to("#sheet", {{ opacity: 1, y: 0, scale: 1, duration: 0.3, ease: "back.out(2)" }}, {T(a)});')
def sheet_out(b): js.append(f'tl.to("#sheet", {{ opacity: 0, y: -30, scale: 0.92, duration: 0.2, ease: "power2.in" }}, {T(b - 0.2)});')
def bump(t): js.append(f'tl.to("#cnt", {{ scale: 1.25, duration: 0.14, yoyo: true, repeat: 1, ease: "power1.inOut" }}, {T(t)});')
# 1) "I'd write down what the lead was" -> "the list started to grow" -> "one a day"
sheet_in(29.45)
for i, t in enumerate((29.75, 30.15, 30.6)): row_in(i, t)
for i, t in zip(range(3, 7), (32.35, 32.55, 32.72, 32.88)): row_in(i, t)
js.append('tl.to("#perday", { opacity: 1, scale: 1, duration: 0.25, ease: "back.out(3)" }, 34.4);')
js.append('tl.to("#perday", { opacity: 0, duration: 0.15 }, 35.3);')
sheet_out(35.55)
# 2) "And I had about 12 leads at that stage"
sheet_in(43.15)
for i, t in zip(range(7, 12), (43.45, 43.56, 43.67, 43.78, 43.89)): row_in(i, t)
bump(43.95)
sheet_out(45.55)
# 3) "the exact same as when I had 12 leads"
sheet_in(58.2); bump(58.8); bump(59.1)
sheet_out(59.5)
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
.sheet {{ position:absolute; top:40px; left:0; right:0; margin:auto; width:960px; background:#fff; border:5px solid #000; border-radius:22px; overflow:hidden;
  box-shadow:0 10px 0 #000, 0 18px 40px rgba(0,0,0,.3); opacity:0; }}
.shead {{ position:relative; display:flex; align-items:center; gap:12px; background:#188038; color:#fff; font-weight:900; font-size:30px; padding:10px 18px; }}
.sic {{ font-size:30px; }}
.badge {{ position:absolute; right:12px; top:7px; display:inline-block; background:#fff; color:#188038; border:4px solid #000; border-radius:999px; padding:2px 18px; font-size:30px; }}
.cols, .row {{ display:grid; grid-template-columns:34px 1fr 118px; }}
.cols {{ grid-template-columns:34px 1fr 118px 34px 1fr 118px; background:#f1f3f4; border-bottom:2px solid #dadce0; font-weight:800; font-size:17px; color:#5f6368; }}
.cols span, .row span {{ padding:3px 8px; border-right:1px solid #dadce0; white-space:nowrap; overflow:hidden; }}
.sgrid {{ display:grid; grid-template-columns:1fr 1fr; grid-auto-flow:column; grid-template-rows:repeat(6, 31px); }}
.row {{ font-size:20px; font-weight:700; color:#202124; border-bottom:1px solid #e8eaed; align-items:center; }}
.row .rn, .cols .rn {{ color:#5f6368; text-align:center; background:#f8f9fa; }}
.row .rs {{ color:#5f6368; font-weight:600; }}
.perday {{ position:absolute; right:16px; bottom:14px; font-weight:900; font-size:34px; color:#fff; background:#7c3aed; border:4px solid #000; border-radius:999px; padding:4px 20px; box-shadow:0 5px 0 #000; }}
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
