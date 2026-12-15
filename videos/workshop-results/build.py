#!/usr/bin/env python3
"""Workshop results (JoeyMade): captions only, no cuts, original footage and audio untouched."""
import json, html, difflib, re
W, H, FPS = 1080, 1920, 30
TOTAL = 2014 / 30
NAVY, NAVY2, GOLD, CREAM, INK, GREEN, RED = "#2B1631", "#3A2142", "#D7EC4C", "#F5F2EA", "#140A17", "#2FB36B", "#E5484D"
esc = lambda s: html.escape(s, quote=True)
T = lambda x: f"{x:.3f}"
norm = lambda w: re.sub(r"[^a-z0-9%$']", "", w.lower())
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
for k in range(len(tm)):
    if tm[k] is None:
        p = next(tm[q] for q in range(k - 1, -1, -1) if tm[q] is not None); n = next((tm[q] for q in range(k + 1, len(tm)) if tm[q] is not None), p + 0.3)
        tm[k] = (p + n) / 2
words = [dict(text=w, t=round(max(t, 0.05), 3)) for w, t in zip(toks, tm)]
chunks, k = [], 0
for ln in LINES:
    n = len(ln.split()); chunks.append(words[k:k + n]); k += n
def wt(text, after=0.0): return next(w["t"] for w in words if w["t"] > after and norm(w["text"]) == norm(text))
SUB = []
for ci, c in enumerate(chunks):
    s0 = c[0]["t"] - 0.04; nx = chunks[ci + 1][0]["t"] - 0.04 if ci + 1 < len(chunks) else TOTAL
    SUB.append((max(0, s0), min(nx, c[-1]["t"] + 0.8) if ci + 1 < len(chunks) else TOTAL, c))
over, js = [], []
for gi, (s, e, c) in enumerate(SUB):
    over.append(f'<div class="sub" id="s{gi}"><p>{esc(" ".join(w["text"] for w in c))}</p></div>')
    js.append(f'tl.set("#s{gi}", {{ opacity: 0 }}, 0); tl.set("#s{gi}", {{ opacity: 1 }}, {T(s)}); tl.set("#s{gi}", {{ opacity: 0 }}, {T(e)});')
js.append(f'tl.set({{}}, {{}}, {T(TOTAL)});')
css = f"""
* {{ margin:0; padding:0; box-sizing:border-box; }}
html, body {{ width:{W}px; height:{H}px; overflow:hidden; background:transparent; }}
#root {{ position:relative; width:100%; height:100%; overflow:hidden; background:transparent; font-family:'Montserrat', sans-serif; }}
.sub {{ position:absolute; left:30px; right:30px; top:1300px; height:160px; display:flex; align-items:center; justify-content:center; opacity:0; }}
.sub p {{ font-weight:900; font-size:64px; line-height:1.12; color:#fff; text-align:center; white-space:nowrap; -webkit-text-stroke:11px #000; paint-order:stroke fill; }}
"""
open("index.html", "w").write(f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={W}, height={H}" />
    <title>Workshop results</title>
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
for s, e, c in SUB: print(f"{s:5.2f}-{e:5.2f} [{len(' '.join(w['text'] for w in c)):2d}] {' '.join(w['text'] for w in c)}")
