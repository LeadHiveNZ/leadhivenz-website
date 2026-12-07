#!/usr/bin/env python3
"""Joey Made 2: jump-cut edit (edl.json, source frame ranges in script order) + overlay: hook card, photo cut-ins
on the words they belong to, word-by-word captions (JoeyMade style: white, black outline, one position)."""
import json, html
F = 30; W, H = 1080, 1920
esc = lambda s: html.escape(s, quote=True)
def T(x): return f"{x:.3f}"
E = json.load(open("edl.json"))["EDL"]
SEGS, cum = [], 0
for lab, a, b in E: SEGS.append((lab, a / F, b / F, cum / F)); cum += b - a
TOTAL = round(cum / F, 3)
def omap(t):
    for lab, a, b, o in SEGS:
        if a - 0.15 <= t <= b: return o + max(0.0, t - a)
    return None
def seg_out(lab): return next((o, o + (b - a)) for l, a, b, o in SEGS if l == lab)
def seg_last(lab):
    ps = [(o, o + (b - a)) for l, a, b, o in SEGS if l == lab]; return ps[0][0], ps[-1][1]
FIX = {"Tilly,": "Tui.", "Hostfix,": "HostFix,", "a.m.": "am", "took": "talked", "water": "order", "Perfume": "perfume", "obviously": "Obviously", "cleaner": "cleaner.", "quote": "quote.", "full-time": "full-time,", "Which": "which", "high": "high-", "paying": "paying"}
words = []
raw = json.load(open("words.json")); i = 0
while i < len(raw):
    w, t = raw[i]; nxt = raw[i + 1][0] if i + 1 < len(raw) else ""
    o = omap(t)
    if o is None: i += 1; continue
    if w == "Lead" and nxt == "Hive,": w = "LeadHive,"; i += 1
    elif w == "Host" and nxt.startswith("Fix"): w = "HostFix" + nxt[3:]; i += 1
    elif w == "the" and nxt == "Tipsy": w = "The"
    elif w == "But" and t < 214: i += 1; continue       # cut before "my first ever business"
    w = FIX.get(w, w)
    if w == "I'm" and 60 < t < 61: w = "and"           # "…for a couple of months, and in the morning…"
    if w == "morning." and 61 < t < 62: w = "morning,"
    if w == "a" and 96 < t < 96.2: w = "A"
    if w == "my" and 213 < t < 213.3: w = "My"
    if w == "and" and 116.5 < t < 116.9: w = "And"
    if w == "maintenance," and 282 < t < 283: w = "maintenance."
    if w == "that's" and 18.9 < t < 19.1: w = "That's"
    if w == "one" and 98.5 < t < 98.7: w = "One"
    if w == "oils," and 109.3 < t < 109.6: w = "oils."
    if w == "calls" and 167 < t < 167.2: w = "calls."
    if w == "China." and 172.7 < t < 172.9: w = "China,"
    if w == "you're" and 16.6 < t < 16.8: w = "You're"
    if w == "it's" and 290.9 < t < 291.0: w = "It's"
    words.append(dict(text=w, t=round(max(o, 0.05), 3), src=t)); i += 1
# words the transcript put just outside the cut points but that are in the audio
o = seg_out("hf1")[0]; words.append(dict(text="But", t=round(o + 0.02, 3), src=278.6))
o = seg_out("work")[0]; words.append(dict(text="work.", t=round(o + 0.95, 3), src=19.9))
words.sort(key=lambda d: d["t"])
# glue "high-" + "paying"
for k in range(len(words) - 1):
    if words[k]["text"] == "high-": words[k]["text"] = "high-paying"; words[k + 1]["text"] = ""
words = [w for w in words if w["text"]]
for k in range(1, len(words)): words[k]["t"] = max(words[k]["t"], words[k - 1]["t"] + 0.06)
def at(word, lab):
    o0, o1 = seg_last(lab)
    return next(w["t"] for w in words if w["text"].lower().strip(",.?!") == word and o0 - 0.05 <= w["t"] <= o1 + 0.05)
# captions
chunks, cur = [], []
for k, w in enumerate(words):
    cur.append(w); nx = words[k + 1] if k + 1 < len(words) else None
    n = len(" ".join(x["text"] for x in cur)); nn = n + 1 + len(nx["text"]) if nx else 0
    if nx is None or w["text"][-1] in ".?!" or (w["text"][-1] in ",:" and n >= 12) or nn > 26 or nx["t"] - w["t"] > 0.7:
        chunks.append(cur); cur = []
SUB = []
for ci, c in enumerate(chunks):
    s = c[0]["t"] - 0.04; nx = chunks[ci + 1][0]["t"] - 0.04 if ci + 1 < len(chunks) else TOTAL
    SUB.append((s, min(nx, c[-1]["t"] + 0.85), c))
over, js = [], []
def fin(sel, a, d=0.3, s0=0.92):
    js.append(f'tl.set("{sel}", {{ opacity: 0, scale: {s0} }}, 0);')
    js.append(f'tl.to("{sel}", {{ opacity: 1, scale: 1, duration: {d}, ease: "back.out(1.6)" }}, {T(a)});')
def fout(sel, b, d=0.2):
    js.append(f'tl.to("{sel}", {{ opacity: 0, scale: 0.96, duration: {d}, ease: "power1.in" }}, {T(b - d)});')
    js.append(f'tl.set("{sel}", {{ visibility: "hidden" }}, {T(b)});')
# hook card
over.append('<div class="hook" id="hook">4 BUSINESSES<br/>BY 22</div>'); fin("#hook", 0.08, 0.35); fout("#hook", seg_out("hook1")[1] - 0.05)
# photo cut-ins (top half, above Joe's head)
def cutin(cid, imgs, a, b):
    inner = "".join(f'<div class="card"><img src="assets/{im}" alt="" /></div>' for im in imgs)
    over.append(f'<div class="cutin" id="{cid}">{inner}</div>'); fin(f"#{cid}", a); fout(f"#{cid}", b)
cutin("c_win", ["window_cleaning.png"], at("window", "win") - 0.1, seg_last("win2")[1] - 0.05)
cutin("c_tui", ["tipsy_tui.png"], at("caravan", "tui1") - 0.1, seg_last("tui2")[1] - 0.05)
cutin("c_lh", ["leadhive_au.png", "leadhive_nz.png"], at("leadhive", "lh1") - 0.1, seg_last("lh3")[1] - 0.05)
cutin("c_hf", ["hostfix_app.png"], at("hostfix", "hf1") - 0.1, seg_last("hf1")[1] - 0.05)
for gi, (s, e, c) in enumerate(SUB):
    spans = " ".join(f'<span class="w" id="w{gi}-{wi}">{esc(w["text"])}</span>' for wi, w in enumerate(c))
    over.append(f'<div class="sub" id="s{gi}"><p>{spans}</p></div>')
    js.append(f'tl.set("#s{gi}", {{ opacity: 0 }}, 0);'); js.append(f'tl.set("#s{gi}", {{ opacity: 1 }}, {T(s)});')
    for wi, w in enumerate(c):
        js.append(f'tl.set("#w{gi}-{wi}", {{ opacity: 0 }}, 0);'); js.append(f'tl.set("#w{gi}-{wi}", {{ opacity: 1 }}, {T(max(s, w["t"] - 0.03))});')
    js.append(f'tl.set("#s{gi}", {{ opacity: 0, visibility: "hidden" }}, {T(e)});')
js.append(f'tl.set({{}}, {{}}, {T(TOTAL)});')
css = f"""
* {{ margin:0; padding:0; box-sizing:border-box; }}
html, body {{ width:{W}px; height:{H}px; overflow:hidden; background:transparent; }}
#root {{ position:relative; width:100%; height:100%; overflow:hidden; background:transparent; }}
.hook {{ position:absolute; left:40px; right:40px; top:300px; text-align:center; font-family:'Montserrat', sans-serif; font-weight:900; font-size:96px;
  line-height:1.05; color:#fff; -webkit-text-stroke:12px #000; paint-order:stroke fill; letter-spacing:-1px; opacity:0; }}
.cutin {{ position:absolute; left:0; right:0; top:250px; height:430px; display:flex; justify-content:center; align-items:center; gap:36px; opacity:0; }}
.card {{ background:#fff; padding:12px; border-radius:26px; box-shadow:0 18px 44px rgba(0,0,0,0.28); }}
.card img {{ display:block; height:390px; width:auto; border-radius:16px; }}
#c_lh .card img {{ height:300px; }}
#c_hf .card {{ background:transparent; padding:0; box-shadow:none; }}
#c_hf .card img {{ height:430px; filter:drop-shadow(0 18px 40px rgba(0,0,0,0.3)); }}
#c_tui .card {{ border-radius:50%; padding:8px; }}
#c_tui .card img {{ border-radius:50%; }}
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
    <title>JoeyMade 2 edit overlay</title>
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
print("TOTAL", TOTAL, "captions", len(SUB))
