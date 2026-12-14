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
