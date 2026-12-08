#!/usr/bin/env python3
"""Claude AI workshop promo: captions + punchy animated cards over the untouched footage (no edits, audio copied).
Cards live in the sky above Joe's head; captions sit low over the hoodie. Times = source seconds (word starts)."""
import json, html
W, H, TOTAL = 1080, 1920, 26.4
CORAL, INK, CREAM, GOLD = "#d97757", "#1f1e1d", "#faf6ef", "#f2c14e"
CORAL_D = "#b9532f"
esc = lambda s: html.escape(s, quote=True)
def T(x): return f"{x:.3f}"
raw = json.load(open("words.json"))
FIX = {"50.": "$50.", "AI": "AI", "16th": "16th"}
words = [dict(text=FIX.get(w, w), t=round(max(t, 0.05), 3)) for w, t in raw]
for k in range(1, len(words)): words[k]["t"] = max(words[k]["t"], words[k - 1]["t"] + 0.06)
def at(w, after=0.0): return next(x["t"] for x in words if x["text"].lower().strip(",.?!") == w.strip(",.?!") and x["t"] >= after)
KEY = {"$1,000", "claude", "$50.", "zoom", "5pm", "16th", "brain", "projects,", "skills,", "connectors,", "guarantee", "10%", "five", "hours", "admin"}
# captions
chunks, cur = [], []
for k, w in enumerate(words):
    cur.append(w); nx = words[k + 1] if k + 1 < len(words) else None
    n = len(" ".join(x["text"] for x in cur)); nn = n + 1 + len(nx["text"]) if nx else 0
    if nx is None or w["text"][-1] in ".?!" or (w["text"][-1] in "," and n >= 10) or nn > 22 or nx["t"] - w["t"] > 0.6:
        chunks.append(cur); cur = []
SUB = []
for ci, c in enumerate(chunks):
    s = c[0]["t"] - 0.04; nx = chunks[ci + 1][0]["t"] - 0.04 if ci + 1 < len(chunks) else TOTAL
    SUB.append((s, min(nx, c[-1]["t"] + 0.8), c))
over, js = [], []
def pop(sel, a, d=0.38, s0=0.6, ease="back.out(2.2)"):
    js.append(f'tl.set("{sel}", {{ opacity: 0, scale: {s0} }}, 0);')
    js.append(f'tl.to("{sel}", {{ opacity: 1, scale: 1, duration: {d}, ease: "{ease}" }}, {T(a)});')
def out(sel, b, d=0.22):
    js.append(f'tl.to("{sel}", {{ opacity: 0, scale: 0.92, duration: {d}, ease: "power2.in" }}, {T(b - d)});')
    js.append(f'tl.set("{sel}", {{ visibility: "hidden" }}, {T(b)});')
# 1. price: $1,000 -> slashed -> $50
t1k, t50 = at("$1,000"), at("$50.")
over.append(f'''<div class="zone" id="price">
  <div class="tag">CLAUDE AI WORKSHOP</div>
  <div class="prow"><div class="old" id="old">$1,000<span class="slash" id="slash"></span></div><div class="new" id="new">$50</div></div>
</div>''')
pop("#price", t1k - 0.12, 0.4, 0.7)
js.append('tl.set("#slash", { scaleX: 0 }, 0);')
js.append(f'tl.to("#slash", {{ scaleX: 1, duration: 0.22, ease: "power3.out" }}, {T(t50 - 0.35)});')
js.append(f'tl.to("#old", {{ opacity: 0.55, scale: 0.82, duration: 0.25, ease: "power2.out" }}, {T(t50 - 0.15)});')
pop("#new", t50 - 0.12, 0.42, 0.2, "back.out(3)")
js.append(f'tl.to("#new", {{ rotation: -6, duration: 0.12, yoyo: true, repeat: 1, ease: "power1.inOut" }}, {T(t50 + 0.3)});')
out("#price", at("live") - 0.02)
# 2. ticket: Live on Zoom / 5pm / 16 December
over.append('''<div class="zone mid" id="ticket"><div class="tk">
  <div class="tkrow" id="tk1"><span class="ic">🎥</span>Live on <b>Zoom</b></div>
  <div class="tkrow" id="tk2"><span class="ic">🕔</span><b>5pm</b></div>
  <div class="tkrow" id="tk3"><span class="ic">📅</span><b>16 December</b></div>
</div></div>''')
pop("#ticket", at("live") - 0.08, 0.35, 0.8)
for k, w in ((1, "live"), (2, "5pm"), (3, "16th")):
    js.append(f'tl.set("#tk{k}", {{ opacity: 0, x: -60 }}, 0);')
    js.append(f'tl.to("#tk{k}", {{ opacity: 1, x: 0, duration: 0.3, ease: "back.out(2)" }}, {T(at(w) - 0.06)});')
out("#ticket", at("i'll") - 0.02)
# 3. AI brain
over.append('<div class="zone" id="brain"><div class="big">Your <em>AI brain</em> 🧠</div><div class="sub2">ready for the new year</div></div>')
pop("#brain", at("ai", 9) - 0.1, 0.4, 0.5); out("#brain", at("teach", 11) - 0.02)
# 4. projects / skills / connectors
over.append('''<div class="zone mid" id="chips">
  <div class="chiprow"><div class="chip" id="ch1">📁 Projects</div><div class="chip" id="ch2">⚡ Skills</div><div class="chip" id="ch3">🔌 Connectors</div></div>
  <div class="chip small" id="ch4">+ everything in between</div></div>''')
js.append('tl.set("#chips", { opacity: 1 }, 0);')
for k, w in ((1, "projects"), (2, "skills"), (3, "connectors"), (4, "everything")):
    pop(f"#ch{k}", at(w) - 0.06, 0.3, 0.3, "back.out(2.6)")
out("#chips", at("and", 15) + 0.05)
# 5. guarantee + stats with count-ups
over.append('''<div class="zone" id="guar">
  <div class="badge" id="bdg">✅ GUARANTEED</div></div>
<div class="zone mid" id="stz">
  <div class="stats">
    <div class="stat" id="st1"><div class="num"><span>+</span><span id="n1">0</span><span>%</span></div><div class="lab">more jobs won</div></div>
    <div class="stat" id="st2"><div class="num"><span id="n2">0</span><span class="u">hrs</span></div><div class="lab">admin back / week</div></div>
  </div></div>''')
js.append('tl.set("#guar", { opacity: 1 }, 0); tl.set("#stz", { opacity: 1 }, 0);')
pop("#bdg", at("guarantee") - 0.1, 0.38, 0.4, "back.out(3)")
for k, w, n in ((1, "10%", 10), (2, "five", 5)):
    pop(f"#st{k}", at(w) - 0.12, 0.35, 0.5)
    js.append(f'const c{k} = {{ v: 0 }}; tl.to(c{k}, {{ v: {n}, duration: 0.6, ease: "power2.out", onUpdate: () => {{ document.getElementById("n{k}").textContent = Math.round(c{k}.v); }} }}, {T(at(w) - 0.05)});')
js.append(f'tl.set("#n1", {{ textContent: "0" }}, 0); tl.set("#n2", {{ textContent: "0" }}, 0);')
out("#guar", at("if", 21.5) - 0.02); out("#stz", at("if", 21.5) - 0.02)
# 6. closing card
over.append('''<div class="zone" id="cta">
  <div class="ahead" id="ah">Start the new year<br><em>ahead of the curve</em></div></div>
<div class="zone mid" id="cta2">
  <div class="date" id="dt"><div class="d1">16 DEC</div><div class="d2">5PM · LIVE ON ZOOM · <b>$50</b></div></div>
  <div class="see" id="see">See you there 👋</div></div>''')
js.append('tl.set("#cta", { opacity: 1 }, 0); tl.set("#cta2", { opacity: 1 }, 0);')
pop("#ah", at("ahead") - 0.15, 0.35, 0.7)
pop("#dt", at("16th", 23.5) - 0.1, 0.45, 0.4, "back.out(2.6)")
pop("#see", at("see", 25) - 0.06, 0.35, 0.5)
# captions (word by word, key words coral)
for gi, (s, e, c) in enumerate(SUB):
    spans = " ".join(f'<span class="w{" key" if w["text"].lower() in KEY else ""}" id="w{gi}-{wi}">{esc(w["text"])}</span>' for wi, w in enumerate(c))
    over.append(f'<div class="sub" id="s{gi}"><p>{spans}</p></div>')
    js.append(f'tl.set("#s{gi}", {{ opacity: 0 }}, 0);'); js.append(f'tl.set("#s{gi}", {{ opacity: 1 }}, {T(s)});')
    for wi, w in enumerate(c):
        js.append(f'tl.set("#w{gi}-{wi}", {{ opacity: 0, y: 14 }}, 0);')
        js.append(f'tl.to("#w{gi}-{wi}", {{ opacity: 1, y: 0, duration: 0.12, ease: "power2.out" }}, {T(max(s, w["t"] - 0.03))});')
    js.append(f'tl.set("#s{gi}", {{ opacity: 0, visibility: "hidden" }}, {T(e)});')
js.append(f'tl.set({{}}, {{}}, {T(TOTAL)});')
css = f"""
* {{ margin:0; padding:0; box-sizing:border-box; }}
html, body {{ width:{W}px; height:{H}px; overflow:hidden; background:transparent; }}
#root {{ position:relative; width:100%; height:100%; overflow:hidden; background:transparent; font-family:'Montserrat', sans-serif; }}
.zone {{ position:absolute; left:0; right:0; top:140px; display:flex; flex-direction:column; align-items:center; gap:18px; opacity:0; }}
.tag {{ font-weight:900; font-size:32px; letter-spacing:4px; color:{CREAM}; background:{INK}; padding:10px 26px; border-radius:999px; }}
.prow {{ display:flex; align-items:center; gap:34px; }}
.old {{ position:relative; font-weight:900; font-size:120px; color:#fff; -webkit-text-stroke:10px {INK}; paint-order:stroke fill; letter-spacing:-3px; }}
.slash {{ position:absolute; left:-6%; right:-6%; top:50%; height:18px; margin-top:-9px; background:{CORAL}; border-radius:10px; transform-origin:left center;
  transform:rotate(-8deg); box-shadow:0 4px 0 {INK}; }}
.new {{ font-weight:900; font-size:150px; color:{CORAL}; -webkit-text-stroke:12px {INK}; paint-order:stroke fill; letter-spacing:-4px; opacity:0; }}
.tk {{ background:{CREAM}; border:6px solid {INK}; border-radius:30px; padding:16px 34px; box-shadow:0 14px 0 {INK}; display:flex; flex-direction:column; gap:12px; }}
.tkrow {{ font-weight:800; font-size:48px; color:{INK}; display:flex; align-items:center; gap:18px; opacity:0; }}
.tkrow b {{ color:{CORAL_D}; font-weight:900; }}
.ic {{ font-size:44px; }}
.big {{ font-weight:900; font-size:88px; color:#fff; -webkit-text-stroke:11px {INK}; paint-order:stroke fill; text-align:center; }}
.big em {{ font-style:normal; color:{CORAL}; }}
.sub2 {{ font-weight:800; font-size:44px; color:{CREAM}; background:{INK}; padding:10px 28px; border-radius:999px; }}
#chips, #cta2 {{ gap:16px; }}
.zone.mid {{ top:1090px; }}
.chiprow {{ display:flex; gap:12px; }}
.chip {{ font-weight:900; font-size:40px; color:{INK}; background:{CREAM}; border:5px solid {INK}; border-radius:22px; padding:10px 22px 12px; box-shadow:0 8px 0 {INK}; opacity:0; }}
.chip.small {{ font-size:38px; background:{CORAL}; color:#fff; }}
.badge {{ font-weight:900; font-size:62px; color:{INK}; background:{GOLD}; border:6px solid {INK}; border-radius:999px; padding:12px 40px; box-shadow:0 10px 0 {INK}; opacity:0; }}
.stats {{ display:flex; gap:28px; }}
.stat {{ background:{CREAM}; border:6px solid {INK}; border-radius:30px; padding:16px 30px 20px; box-shadow:0 12px 0 {INK}; text-align:center; opacity:0; min-width:380px; }}
.num {{ font-weight:900; font-size:104px; line-height:1; color:{CORAL_D}; }}
.num .u {{ font-size:64px; margin-left:6px; }}
.lab {{ font-weight:800; font-size:36px; color:{INK}; margin-top:6px; }}
.ahead {{ font-weight:900; font-size:66px; color:#fff; -webkit-text-stroke:9px {INK}; paint-order:stroke fill; text-align:center; line-height:1.1; padding:0 40px; opacity:0; }}
.ahead em {{ font-style:normal; color:{CORAL}; }}
.date {{ background:{CORAL}; border:6px solid {INK}; border-radius:34px; padding:16px 44px 22px; box-shadow:0 14px 0 {INK}; text-align:center; opacity:0; }}
.d1 {{ font-weight:900; font-size:108px; line-height:1; color:#fff; letter-spacing:-2px; }}
.d2 {{ font-weight:900; font-size:40px; color:{INK}; margin-top:6px; }}
.d2 b {{ color:#fff; }}
.see {{ font-weight:900; font-size:46px; color:{INK}; background:{CREAM}; border-radius:999px; padding:10px 34px; opacity:0; }}
.sub {{ position:absolute; left:60px; right:60px; top:1460px; height:220px; display:flex; align-items:center; justify-content:center; opacity:0; }}
.sub p {{ font-weight:900; font-size:76px; line-height:1.12; color:#fff; text-align:center; -webkit-text-stroke:11px #000; paint-order:stroke fill; }}
.w {{ display:inline-block; opacity:0; }}
.w.key {{ color:{CORAL}; }}
"""
open("index.html", "w").write(f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={W}, height={H}" />
    <title>Claude workshop $50 overlay</title>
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
