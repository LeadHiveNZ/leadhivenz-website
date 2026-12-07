#!/usr/bin/env python3
"""JoeyMade intro: captions only (word by word, white with a black outline per the brand guide), rendered with
transparency and composited onto the untouched HDR video. No cuts, no zoom, no colour change, audio copied."""
import json, html
W, H, TOTAL = 1080, 1920, 87.3
esc = lambda s: html.escape(s, quote=True)
def T(x): return f"{x:.3f}"
raw = [[w, t] for w, t in json.load(open("words.json"))]
# spelling / mishearing fixes (checked against re-listens)
FIX = {"Drop": "Dropout.", "starter.": "startup.", "Client,": "client.", "Hive,": None, "Hostfix,": "HostFix,", "Tooie": "Tui.",
       "American": "American,", "here:": "here:", "that.": "that"}
out = []; i = 0
while i < len(raw):
    w, t = raw[i]; nxt = raw[i + 1][0] if i + 1 < len(raw) else ""
    if w == "Drop" and nxt == "out.": out.append(["Dropout.", t]); i += 2; continue
    if w == "1am": out.append(["A", t - 0.12]); out.append(["1am", t]); i += 1; continue
    if w == "kind" and nxt == "of": out.append(["I", t - 0.08]); out.append(["kinda", t]); i += 2; continue
    if w == "months" and t > 22: out.append(["months.", t]); i += 1; continue
    if w == "in" and nxt == "the" and 22 < t < 23: out.append(["In", t]); i += 1; continue
    if w == "morning." and t > 22: out.append(["morning,", t]); i += 1; continue
    if w == "a" and nxt == "hundred": out.append(["$100", t]); i += 3; continue
    if w == "Lead" and nxt == "Hive,": out.append(["LeadHive,", t]); i += 2; continue
    if w == "the" and nxt == "Tipsy": out.append(["The", t]); i += 1; continue
    if 66.9 <= t < 67.7: i += 1; continue          # "put a photo of here": a note to the editor, not captioned (audio untouched)
    if w == "this" and 28.8 < t < 29.1: out.append(["this:", t]); i += 1; continue
    if w == "we" and 56 < t < 56.3: out.append(["We", t]); i += 1; continue
    f = FIX.get(w, w)
    if f is not None: out.append([f, t])
    i += 1
words = [dict(text=w, t=round(max(t, 0.05), 3)) for w, t in out]
for k in range(1, len(words)):
    words[k]["t"] = max(words[k]["t"], words[k - 1]["t"] + 0.06)
# chunks: <= 2 lines (<= 26 chars), break on punctuation and pauses
chunks, cur = [], []
for k, w in enumerate(words):
    cur.append(w); nxt = words[k + 1] if k + 1 < len(words) else None
    n = len(" ".join(x["text"] for x in cur)); nn = n + 1 + len(nxt["text"]) if nxt else 0
    if nxt is None or w["text"][-1] in ".?!" or (w["text"][-1] in ",:)" and n >= 12) or nn > 26 or nxt["t"] - w["t"] > 0.7:
        chunks.append(cur); cur = []
SUB = []
for ci, c in enumerate(chunks):
    s = c[0]["t"] - 0.04
    nx = chunks[ci + 1][0]["t"] - 0.04 if ci + 1 < len(chunks) else TOTAL
    SUB.append((s, min(nx, c[-1]["t"] + 0.85), c))
over, js = [], []
for gi, (s, e, c) in enumerate(SUB):
    spans = " ".join(f'<span class="w" id="w{gi}-{wi}">{esc(w["text"])}</span>' for wi, w in enumerate(c))
    over.append(f'<div class="sub" id="s{gi}"><p>{spans}</p></div>')
    js.append(f'tl.set("#s{gi}", {{ opacity: 0 }}, 0);'); js.append(f'tl.set("#s{gi}", {{ opacity: 1 }}, {T(s)});')
    for wi, w in enumerate(c):
        js.append(f'tl.set("#w{gi}-{wi}", {{ opacity: 0 }}, 0);')
        js.append(f'tl.set("#w{gi}-{wi}", {{ opacity: 1 }}, {T(max(s, w["t"] - 0.03))});')
    js.append(f'tl.set("#s{gi}", {{ opacity: 0, visibility: "hidden" }}, {T(e)});')
js.append(f'tl.set({{}}, {{}}, {T(TOTAL)});')
css = f"""
* {{ margin:0; padding:0; box-sizing:border-box; }}
html, body {{ width:{W}px; height:{H}px; overflow:hidden; background:transparent; }}
#root {{ position:relative; width:100%; height:100%; overflow:hidden; background:transparent; }}
.sub {{ position:absolute; left:70px; right:70px; top:1290px; height:200px; display:flex; align-items:center; justify-content:center; opacity:0; }}
.sub p {{ font-family:'Montserrat', sans-serif; font-weight:800; font-size:70px; line-height:1.15; color:#fff; text-align:center;
  -webkit-text-stroke:10px #000; paint-order:stroke fill; }}
.w {{ opacity:0; }}
"""
open("index.html", "w").write(f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={W}, height={H}" />
    <title>JoeyMade intro captions</title>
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
def stamp(x):
    ms = int(round(x * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s_, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s_:02d},{ms:03d}"
open("captions.srt", "w").write("\n".join(f"{k + 1}\n{stamp(s)} --> {stamp(e)}\n{' '.join(w['text'] for w in c)}\n" for k, (s, e, c) in enumerate(SUB)))
open("transcript.txt", "w").write(" ".join(w["text"] for w in words) + "\n")
print(len(SUB), "caption chunks")
