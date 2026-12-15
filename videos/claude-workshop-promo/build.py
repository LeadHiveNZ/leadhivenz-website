#!/usr/bin/env python3
"""Claude AI workshop promo (JoeyMade): tight cut of IMG_7811 + captions + animated cards (last chance, date, agenda, price, guarantee)."""
import json, html, difflib, re
W, H, FPS = 1080, 1920, 30
TOTAL = (sum(b - a for _, a, b in json.load(open("edl.json"))["EDL"]) + 1) / 30
esc = lambda s: html.escape(s, quote=True)
T = lambda x: f"{x:.3f}"
NUM = {"thirty": "30", "twelve": "12", "five": "five", "fifty": "50"}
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
def pop(sel, t, d=0.32, ease="back.out(2.2)", fr="{ opacity: 0, y: -30, scale: 0.8 }"):
    js.append(f'tl.fromTo("{sel}", {fr}, {{ opacity: 1, y: 0, scale: 1, duration: {d}, ease: "{ease}", immediateRender: false }}, {T(t)});')
def out(sel, t): js.append(f'tl.to("{sel}", {{ opacity: 0, y: -24, scale: 0.94, duration: 0.2, ease: "power2.in" }}, {T(t - 0.2)});')
def hide(*sels):
    for s in sels: js.append(f'tl.set("{s}", {{ opacity: 0 }}, 0);')
# 1) LAST CHANCE + title + date
over.append('<div class="pill warn" id="last">⚠️ LAST CHANCE</div>')
over.append('''<div class="card" id="title"><div class="kick">FOR TRADIES</div><div class="big">CLAUDE AI<br>WORKSHOP</div>
  <div class="chips"><span class="chip" id="c5">🕔 5PM</span><span class="chip" id="cd">📅 WED 16 DEC</span></div></div>''')
hide("#last", "#title", "#c5", "#cd")
t_last = wt("last"); pop("#last", t_last - 0.05, ease="back.out(3)")
js.append(f'tl.to("#last", {{ scale: 1.08, duration: 0.18, yoyo: true, repeat: 3, ease: "sine.inOut" }}, {T(t_last + 0.35)});')
out("#last", wt("Claude") - 0.02)
pop("#title", wt("Claude") - 0.05)
pop("#c5", wt("5pm") - 0.05, ease="back.out(3)", fr="{ opacity: 0, y: 20, scale: 0.5 }")
pop("#cd", wt("Wednesday,") - 0.05, ease="back.out(3)", fr="{ opacity: 0, y: 20, scale: 0.5 }")
js.append(f'tl.to("#cd", {{ scale: 1.12, duration: 0.15, yoyo: true, repeat: 1 }}, {T(wt("16th"))});')
t_go = wt("We're"); out("#title", t_go)
# 2) agenda checklist
AG = [("🧠", "Claude AI brain", "brain,"), ("🔌", "Connectors to use", "connectors"), ("🧾", "Invoice + quoting admin", "invoice"),
      ("⏱️", "Save 5 hrs admin a week", "five"), ("📈", "Win 10% more jobs", "10%")]
items = "".join(f'<div class="it" id="a{i}"><span class="tick" id="k{i}">✓</span><span class="em">{e}</span>{esc(t)}</div>' for i, (e, t, _) in enumerate(AG))
over.append(f'<div class="card list" id="agenda"><div class="lh">WHAT WE\'RE COVERING</div>{items}</div>')
hide("#agenda", *[f"#a{i}" for i in range(5)], *[f"#k{i}" for i in range(5)])
pop("#agenda", t_go + 0.05)
for i, (_, _, key) in enumerate(AG):
    t = wt(key, t_go) - 0.08
    pop(f"#a{i}", t, d=0.25, ease="power3.out", fr="{ opacity: 0, x: -40 }") if False else js.append(f'tl.fromTo("#a{i}", {{ opacity: 0, x: -50 }}, {{ opacity: 1, x: 0, duration: 0.25, ease: "power3.out", immediateRender: false }}, {T(t)});')
    js.append(f'tl.fromTo("#k{i}", {{ opacity: 0, scale: 2.2, rotation: -20 }}, {{ opacity: 1, scale: 1, rotation: 0, duration: 0.3, ease: "back.out(3)", immediateRender: false }}, {T(t + 0.2)});')
t_i = wt("I", wt("quote.")); out("#agenda", t_i + 0.05)
# 3) price: $1,000 vs $50
over.append('''<div class="card price" id="price"><div class="row"><span class="lab">OTHERS</span><span class="old" id="old">$1,000<i id="strike"></i></span></div>
  <div class="row"><span class="lab">ME</span><span class="new" id="new">$50</span></div></div>''')
hide("#price", "#old", "#new")
js.append('tl.set("#strike", { scaleX: 0 }, 0);')
t_th = wt("thousand"); pop("#price", t_th - 0.3)
pop("#old", t_th - 0.05, fr="{ opacity: 0, y: 10, scale: 0.7 }")
js.append(f'tl.to("#strike", {{ scaleX: 1, duration: 0.25, ease: "power2.out" }}, {T(wt("flat") - 0.1)});')
t_50 = wt("$50."); pop("#new", t_50 - 0.08, d=0.4, ease="elastic.out(1, 0.5)", fr="{ opacity: 0, y: 0, scale: 0.2 }")
# not making a dollar
over.append('<div class="pill zero" id="zero">💸 $0 PROFIT FOR ME</div>')
hide("#zero")
t_af = wt("After"); out("#price", t_af + 0.6)
pop("#zero", wt("dollar") - 0.1, ease="back.out(3)")
t_and = wt("And", t_af); out("#zero", t_and + 0.1)
# 4) guarantee
over.append('''<div class="card guar" id="guar"><div class="shield">🛡️</div><div class="gt">MONEY-BACK<br>GUARANTEE</div>
  <div class="gb" id="gb">Get nothing out of it?<br><b>$50 BACK</b></div></div>''')
hide("#guar", "#gb")
pop("#guar", wt("guarantee", t_and) - 0.1)
pop("#gb", wt("give", t_and) - 0.05, fr="{ opacity: 0, y: 20, scale: 0.8 }")
t_you = wt("You", wt("back.", t_and)); out("#guar", t_you + 0.05)
# 5) end card
over.append('''<div class="card end" id="end"><div class="kick">CLAUDE AI WORKSHOP</div><div class="eb">TOMORROW</div>
  <div class="chips"><span class="chip">📅 WED 16 DEC</span><span class="chip">🕔 5PM</span><span class="chip hot">$50</span></div></div>''')
hide("#end")
pop("#end", t_you + 0.1)
js.append(f'tl.to("#end", {{ scale: 1.05, duration: 0.2, yoyo: true, repeat: 1, ease: "sine.inOut" }}, {T(wt("See") - 0.05)});')
for gi, (s, e, c) in enumerate(SUB):
    over.append(f'<div class="sub" id="s{gi}"><p>{esc(" ".join(w["text"] for w in c))}</p></div>')
    js.append(f'tl.set("#s{gi}", {{ opacity: 0 }}, 0); tl.set("#s{gi}", {{ opacity: 1 }}, {T(s)}); tl.set("#s{gi}", {{ opacity: 0 }}, {T(e)});')
js.append(f'tl.set({{}}, {{}}, {T(TOTAL)});')
css = f"""
* {{ margin:0; padding:0; box-sizing:border-box; }}
html, body {{ width:{W}px; height:{H}px; overflow:hidden; background:transparent; }}
#root {{ position:relative; width:100%; height:100%; overflow:hidden; background:transparent; font-family:'Montserrat', sans-serif; }}
.pill {{ position:absolute; top:120px; left:0; right:0; margin:auto; width:max-content; font-weight:900; font-size:58px; letter-spacing:1px; color:#000;
  background:#FFD60A; border:6px solid #000; border-radius:999px; padding:14px 40px; box-shadow:0 10px 0 #000; }}
.pill.zero {{ background:#fff; font-size:48px; top:140px; }}
.card {{ position:absolute; top:70px; left:0; right:0; margin:auto; width:900px; background:#fff; border:6px solid #000; border-radius:34px; box-shadow:0 12px 0 #000;
  padding:26px 34px; text-align:center; color:#111; }}
.kick {{ display:inline-block; font-weight:900; font-size:30px; letter-spacing:3px; color:#fff; background:#E8590C; border-radius:999px; padding:6px 22px; }}
.big {{ font-weight:900; font-size:92px; line-height:0.98; margin:14px 0 18px; letter-spacing:-1px; }}
.eb {{ font-weight:900; font-size:96px; line-height:1; margin:14px 0 18px; color:#E8590C; -webkit-text-stroke:3px #000; paint-order:stroke fill; }}
.chips {{ display:flex; justify-content:center; gap:16px; flex-wrap:wrap; }}
.chip {{ display:inline-block; font-weight:900; font-size:40px; background:#FFD60A; border:5px solid #000; border-radius:18px; padding:6px 20px; }}
.chip.hot {{ background:#22C55E; color:#fff; -webkit-text-stroke:2px #000; paint-order:stroke fill; }}
.list {{ text-align:left; padding:22px 30px 18px; top:60px; }}
.lh {{ font-weight:900; font-size:32px; letter-spacing:3px; color:#E8590C; margin-bottom:10px; text-align:center; }}
.it {{ display:flex; align-items:center; gap:14px; font-weight:800; font-size:39px; line-height:1; padding:10px 0; border-top:3px solid #eee; }}
.tick {{ display:inline-flex; align-items:center; justify-content:center; width:46px; height:46px; border-radius:12px; background:#22C55E; color:#fff; font-weight:900; font-size:36px; border:4px solid #000; flex:none; }}
.em {{ font-size:40px; width:50px; text-align:center; flex:none; }}
.price {{ padding:22px 40px; width:760px; }}
.price .row {{ display:flex; align-items:center; justify-content:space-between; padding:8px 0; }}
.lab {{ font-weight:900; font-size:40px; letter-spacing:3px; color:#666; }}
.old {{ position:relative; font-weight:900; font-size:90px; color:#999; }}
.old i {{ position:absolute; left:-6px; right:-6px; top:50%; height:12px; margin-top:-6px; background:#E03131; border-radius:6px; transform-origin:left center; }}
.new {{ font-weight:900; font-size:150px; line-height:1; color:#22C55E; -webkit-text-stroke:5px #000; paint-order:stroke fill; }}
.guar {{ width:820px; }}
.shield {{ font-size:90px; line-height:1; }}
.gt {{ font-weight:900; font-size:72px; line-height:1; margin:8px 0 14px; }}
.gb {{ font-weight:800; font-size:38px; color:#333; }}
.gb b {{ display:inline-block; margin-top:6px; font-weight:900; font-size:64px; color:#fff; background:#22C55E; border:5px solid #000; border-radius:16px; padding:2px 22px; -webkit-text-stroke:2px #000; paint-order:stroke fill; }}
.sub {{ position:absolute; left:40px; right:40px; top:1300px; height:160px; display:flex; align-items:center; justify-content:center; opacity:0; }}
.sub p {{ font-weight:900; font-size:66px; line-height:1.12; color:#fff; text-align:center; white-space:nowrap; -webkit-text-stroke:11px #000; paint-order:stroke fill; }}
"""
open("index.html", "w").write(f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={W}, height={H}" />
    <title>Claude AI workshop promo</title>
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
for s, e, c in SUB: print(f"{s:5.2f} [{len(' '.join(w['text'] for w in c)):2d}] {' '.join(w['text'] for w in c)}")
