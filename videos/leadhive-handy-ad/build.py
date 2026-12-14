#!/usr/bin/env python3
"""LeadHive 'Handy' ad: plain JoeyMade captions + LeadHive-purple animated cards over the untouched footage.
No cuts. Cards live in the wall space above Joe's head (y 90-540); captions sit low over the shirt/hand.
All times are source seconds (word starts from words.json)."""
import json, html
W, H, TOTAL = 1080, 1920, 1060 / 30
P1, P2, INK, CYAN, OK, BAD = "#7c3aed", "#a855f7", "#0a0a0f", "#2afff0", "#22c55e", "#ef4444"
esc = lambda s: html.escape(s, quote=True)
def T(x): return f"{x:.3f}"

# ---------- words + display fixes (literal wording, numbers as digits) ----------
raw = [(w, round(max(t, 0.05), 3)) for w, t in json.load(open("words.json"))]
words, k = [], 0
while k < len(raw):
    w, t = raw[k]
    if w == "five" and raw[k + 1][0] == "thousand" and raw[k + 2][0] == "dollars":
        words.append(dict(text="$5,000", t=t)); k += 3; continue
    w = {"three": "3", "ninety": "90", "ninety.": "90.", "thirty": "30"}.get(w, w)
    words.append(dict(text=w, t=t)); k += 1
def at(w, after=0.0): return next(x["t"] for x in words if x["text"].lower().strip(",.?!") == w.lower().strip(",.?!") and x["t"] >= after)

# ---------- caption chunks (<= 22 chars, break on punctuation / gaps) ----------
STARTS = [0.08, 0.80, 1.60, 2.64, 3.68, 4.24, 5.52, 6.56, 7.84, 9.44, 10.32, 11.44, 12.08, 12.88, 14.16, 15.04, 15.60,
          16.82, 17.38, 18.10, 18.50, 19.30, 19.94, 20.58, 21.62, 22.26, 22.98, 23.70, 24.74, 25.30, 26.02, 26.50, 26.90,
          27.46, 28.58, 29.46, 30.10, 30.74, 31.22, 32.10, 33.22, 34.10, 34.58]
chunks = []
for w in words:
    if any(abs(w["t"] - x) < 0.005 for x in STARTS) or not chunks: chunks.append([w])
    else: chunks[-1].append(w)
assert len(chunks) == len(STARTS), (len(chunks), len(STARTS))
for c in chunks: assert len(" ".join(x["text"] for x in c)) <= 22, c
SUB = []
for ci, c in enumerate(chunks):
    s = c[0]["t"] - 0.04; nx = chunks[ci + 1][0]["t"] - 0.04 if ci + 1 < len(chunks) else TOTAL
    SUB.append((max(0, s), min(nx, c[-1]["t"] + 0.9) if ci + 1 < len(chunks) else TOTAL, c))

over, js = [], []
def pop(sel, a, d=0.38, s0=0.6, ease="back.out(2.2)", y=0):
    js.append(f'tl.set("{sel}", {{ opacity: 0, scale: {s0}, y: {y} }}, 0);')
    js.append(f'tl.to("{sel}", {{ opacity: 1, scale: 1, y: 0, duration: {d}, ease: "{ease}" }}, {T(a)});')
def slide(sel, a, x=-80, d=0.32):
    js.append(f'tl.set("{sel}", {{ opacity: 0, x: {x} }}, 0);')
    js.append(f'tl.to("{sel}", {{ opacity: 1, x: 0, duration: {d}, ease: "back.out(1.8)" }}, {T(a)});')
def out(sel, b, d=0.22):
    js.append(f'tl.to("{sel}", {{ opacity: 0, scale: 0.9, y: -20, duration: {d}, ease: "power2.in" }}, {T(b - d)});')
    js.append(f'tl.set("{sel}", {{ visibility: "hidden" }}, {T(b)});')
def show(sel): js.append(f'tl.set("{sel}", {{ opacity: 1 }}, 0);')
def count(el, a, n, d=0.7, fmt="Math.round(o.v)"):
    js.append(f'tl.set("#{el}", {{ textContent: "{0 if "$" not in fmt else "$0"}" }}, 0);')
    js.append(f'(() => {{ const o = {{ v: 0 }}; tl.to(o, {{ v: {n}, duration: {d}, ease: "power2.out", onUpdate: () => {{ document.getElementById("{el}").textContent = {fmt}; }} }}, {T(a)}); }})();')
def sweep(sel, a, d=0.6):  # light sweep across a card
    js.append(f'tl.set("{sel} .shine", {{ xPercent: -120 }}, 0);')
    js.append(f'tl.to("{sel} .shine", {{ xPercent: 220, duration: {d}, ease: "power2.inOut" }}, {T(a)});')
def draw(sel, a, d=0.3, L=80):
    js.append(f'tl.set("{sel}", {{ strokeDasharray: {L}, strokeDashoffset: {L} }}, 0);')
    js.append(f'tl.to("{sel}", {{ strokeDashoffset: 0, duration: {d}, ease: "power2.out" }}, {T(a)});')
CHECK = '<svg viewBox="0 0 40 40" class="ck"><path d="M9 21 L17 29 L32 12" /></svg>'

# ---------- A. the offer: $5,000 / 3 months -> 90 qualified inquiries (0.05 - 6.5) ----------
over.append(f'''<div class="zone" id="sA">
  <div class="pill" id="aTag">🔨 HANDYMEN</div>
  <div class="row" id="aRow"><div class="chip big" id="aPrice"><span id="aP">$0</span></div><svg class="arr" id="aArr" viewBox="0 0 90 40"><path d="M4 20 H78 M62 6 L80 20 L62 34"/></svg><div class="chip big" id="aTime">3 months</div></div>
  <div class="card hero" id="aHero"><div class="shine"></div><div class="num" id="aNum">0</div><div class="lab" id="aLab">QUALIFIED<br>INQUIRIES</div></div>
</div>''')
show("#sA")
pop("#aTag", 0.1, 0.4, 0.4, "back.out(3)")
pop("#aPrice", at("$5,000") - 0.1, 0.38, 0.5)
count("aP", at("$5,000") - 0.05, 5000, 0.75, '"$" + Math.round(o.v).toLocaleString("en-US")')
draw("#aArr path", at("over") - 0.05, 0.3, 140); show("#aArr")
pop("#aTime", at("3") - 0.1, 0.36, 0.5)
pop("#aHero", at("90") - 0.15, 0.42, 0.5, "back.out(2)")
count("aNum", at("90") - 0.08, 90, 0.8)
slide("#aLab", at("qualified") - 0.06, 60)
sweep("#aHero", at("inquiries?") - 0.05, 0.7)
js.append(f'tl.to("#aNum", {{ scale: 1.15, duration: 0.14, yoyo: true, repeat: 1, ease: "power1.inOut" }}, {T(at("inquiries?") + 0.05)});')
out("#sA", at("by") - 0.02)

# ---------- B. what counts: real jobs (6.55 - 12.85) ----------
over.append('''<div class="zone" id="sB">
  <div class="pill" id="bTag">QUALIFIED INQUIRY =</div>
  <div class="stamp" id="bStamp">REAL JOBS ✅</div>
  <div class="grid">
    <div class="chip job" id="b1"><span class="ic">🏠</span>Renovations</div>
    <div class="chip job" id="b2"><span class="ic">🪵</span>Decks</div>
    <div class="chip job" id="b3"><span class="ic">🚧</span>Fences</div>
    <div class="chip job" id="b4"><span class="ic">🚪</span>Wall &amp; door damage</div>
  </div>
</div>''')
show("#sB")
pop("#bTag", at("by") - 0.04, 0.35, 0.5)
js.append('tl.set("#bStamp", { opacity: 0, scale: 2.4, rotation: -10 }, 0);')
js.append(f'tl.to("#bStamp", {{ opacity: 1, scale: 1, rotation: -3, duration: 0.3, ease: "power4.in" }}, {T(at("real") - 0.2)});')
js.append(f'tl.to("#bStamp", {{ y: 6, duration: 0.06, yoyo: true, repeat: 1 }}, {T(at("real") + 0.1)});')
for i, w in ((1, "renovations"), (2, "decks"), (3, "fences"), (4, "internal")):
    pop(f"#b{i}", at(w) - 0.08, 0.34, 0.3, "back.out(2.6)", 30)
out("#sB", at("any") - 0.02)

# ---------- C. what doesn't count (12.85 - 16.7) ----------
over.append('''<div class="zone" id="sC">
  <div class="pill bad" id="cTag">DOESN'T COUNT</div>
  <div class="row">
    <div class="chip dud" id="c1">DIY jobs<span class="slash" id="cs1"></span></div>
    <div class="chip dud" id="c2">Dead leads<span class="slash" id="cs2"></span></div>
  </div>
  <div class="line" id="cLine">❌ not towards your <b id="c90">90</b></div>
</div>''')
show("#sC")
pop("#cTag", at("any") - 0.04, 0.34, 0.5)
pop("#c1", at("diy") - 0.1, 0.34, 0.4)
pop("#c2", at("dead") - 0.1, 0.34, 0.4)
for i, dt in ((1, 0.0), (2, 0.12)):
    js.append(f'tl.set("#cs{i}", {{ scaleX: 0, rotation: -5 }}, 0);')
    js.append(f'tl.to("#cs{i}", {{ scaleX: 1, duration: 0.2, ease: "power3.out" }}, {T(at("not") - 0.1 + dt)});')
    js.append(f'tl.to("#c{i}", {{ opacity: 0.55, duration: 0.25 }}, {T(at("not") + 0.1 + dt)});')
    js.append(f'tl.to("#c{i}", {{ x: 10, duration: 0.05, yoyo: true, repeat: 3, ease: "none" }}, {T(at("not") + 0.08 + dt)});')
pop("#cLine", at("go") - 0.05, 0.34, 0.6)
js.append(f'tl.to("#c90", {{ scale: 1.35, duration: 0.15, yoyo: true, repeat: 1 }}, {T(at("90", 10) - 0.02)});')
out("#sC", at("create") - 0.18)

# ---------- D. done for you checklist + tracked & recorded (16.8 - 22.95) ----------
over.append(f'''<div class="zone" id="sD">
  <div class="card list" id="dCard">
    <div class="li" id="d1"><span class="box">{CHECK}</span>Landing page</div>
    <div class="li" id="d2"><span class="box">{CHECK}</span>Google Ads</div>
    <div class="li" id="d3"><span class="box">{CHECK}</span>Call tracking number</div>
  </div>
  <div class="rec" id="dRec"><span class="dot" id="dDot"></span><b>REC</b> every lead tracked &amp; recorded</div>
</div>''')
show("#sD")
pop("#dCard", at("create") - 0.12, 0.38, 0.6)
for i, w in ((1, "landing"), (2, "google"), (3, "call")):
    slide(f"#d{i}", at(w) - 0.25, -70)
    draw(f"#d{i} .ck path", at(w) + 0.05, 0.28, 60)
    js.append(f'tl.fromTo("#d{i} .box", {{ scale: 1 }}, {{ scale: 1.25, duration: 0.12, yoyo: true, repeat: 1, immediateRender: false }}, {T(at(w) + 0.05)});')
pop("#dRec", at("every") - 0.1, 0.36, 0.5)
js.append(f'tl.to("#dDot", {{ opacity: 0.15, duration: 0.3, yoyo: true, repeat: 5, ease: "power1.inOut" }}, {T(at("every") + 0.2)});')
out("#sD", at("a", 22.5) - 0.02)

# ---------- E. minimum 30 a month (23.0 - 24.75) ----------
over.append('''<div class="zone" id="sE">
  <div class="card hero" id="eCard"><div class="shine"></div>
    <div class="elab">MINIMUM</div>
    <div class="erow"><div class="num" id="eNum">0</div><div class="eper">/ month</div></div>
    <div class="bar"><div class="fill" id="eFill"></div></div>
  </div>
</div>''')
show("#sE")
pop("#eCard", at("a", 22.5) - 0.04, 0.36, 0.6)
count("eNum", at("30") - 0.12, 30, 0.6)
js.append('tl.set("#eFill", { scaleX: 0 }, 0);')
js.append(f'tl.to("#eFill", {{ scaleX: 1, duration: 0.9, ease: "power2.out" }}, {T(at("30") - 0.12)});')
sweep("#eCard", at("month") - 0.1, 0.6)
out("#sE", at("and", 24.5) - 0.02)

# ---------- F/G. shared leads race to the bottom -> only 1 handyman per region (24.75 - 30.72) ----------
tradies = "".join(f'<div class="tr" id="t{i}">👷</div>' for i in range(5))
over.append(f'''<div class="zone abs" id="sF">
  <div class="pill bad fpill" id="fTag">SHARED LEADS 👎</div>
  <div class="chart" id="fChart">
    <svg viewBox="0 0 640 170" class="csvg"><path class="grid" d="M0 40 H640 M0 90 H640 M0 140 H640"/>
      <path class="drop" id="fLine" d="M14 22 L120 44 L200 32 L300 88 L380 74 L480 128 L600 152"/><circle id="fDot" cx="600" cy="152" r="14"/></svg>
    <div class="clab" id="fLab">RACE TO THE BOTTOM 📉</div>
  </div>
  <div class="trow" id="fTr">{tradies}</div>
  <div class="pill good gtitle" id="gT">ONLY 1 HANDYMAN</div>
  <div class="region" id="gR">📍 PER REGION 🔒</div>
</div>''')
show("#sF")
pop("#fTag", at("it's", 24.8) - 0.04, 0.34, 0.5)
pop("#fChart", at("race") - 0.4, 0.3, 0.8)
draw("#fLine", at("race") - 0.2, 0.75, 760)
pop("#fDot", at("bottom") + 0.05, 0.25, 0.2, "back.out(3)")
pop("#fLab", at("bottom") - 0.1, 0.3, 0.7)
js.append(f'tl.to("#fChart", {{ opacity: 0, scale: 0.85, duration: 0.22, ease: "power2.in" }}, {T(at("competing") + 0.05)});')
for i in range(5):
    pop(f"#t{i}", at("multiple") - 0.12 + i * 0.08, 0.3, 0.2, "back.out(3)", 40)
    js.append(f'tl.to("#t{i}", {{ y: -8, duration: 0.18, yoyo: true, repeat: 3, ease: "sine.inOut" }}, {T(at("multiple") + 0.3 + i * 0.05)});')
tI = at("i", 28.4)
for s in ("#fTag",):
    js.append(f'tl.to("{s}", {{ opacity: 0, y: -30, duration: 0.25, ease: "power2.in" }}, {T(tI - 0.05)});')
for i, dx in ((0, -1), (1, -1), (3, 1), (4, 1)):
    js.append(f'tl.to("#t{i}", {{ y: 160, x: {dx * 60}, rotation: {dx * 35}, opacity: 0, duration: 0.45, ease: "power2.in" }}, {T(at("one", 28.5) - 0.1 + abs(i - 2) * 0.05)});')
js.append(f'tl.to("#t2", {{ scale: 1.7, duration: 0.4, ease: "back.out(2)" }}, {T(at("one", 28.5) + 0.05)});')
js.append(f'tl.to("#t2", {{ filter: "drop-shadow(0 0 22px {P2})", duration: 0.3 }}, {T(at("one", 28.5) + 0.05)});')
pop("#gT", at("only", 28.5) - 0.06, 0.34, 0.5)
js.append('tl.set("#gR", { opacity: 0, scale: 2.2, rotation: 6 }, 0);')
js.append(f'tl.to("#gR", {{ opacity: 1, scale: 1, rotation: 0, duration: 0.28, ease: "power4.in" }}, {T(at("region.") - 0.2)});')
out("#sF", at("to", 30.5) - 0.02)

# ---------- H. CTA (30.74 - end) ----------
over.append('''<div class="zone" id="sH">
  <div class="card q" id="hQ"><span class="pin"><span class="ring" id="r1"></span><span class="ring" id="r2"></span>📍</span><span>Is your region <b id="hAv">available?</b></span></div>
  <div class="btn" id="hBtn"><div class="shine"></div>TAP THE BUTTON BELOW <span class="hand" id="hHand">👇</span></div>
  <div class="row steps">
    <div class="chip step" id="h1">📝 Send details</div>
    <svg class="arr sm" id="hArr" viewBox="0 0 90 40"><path d="M4 20 H78 M62 6 L80 20 L62 34"/></svg>
    <div class="chip step hot" id="h2"><span id="hPh">📞</span> Quick call</div>
  </div>
</div>''')
show("#sH")
pop("#hQ", at("to", 30.5) - 0.06, 0.38, 0.6)
for i, dt in ((1, 0.0), (2, 0.5)):
    js.append(f'tl.set("#r{i}", {{ scale: 0.4, opacity: 0 }}, 0);')
    js.append(f'tl.to("#r{i}", {{ keyframes: [{{ opacity: 0.9, scale: 0.6, duration: 0.05 }}, {{ opacity: 0, scale: 2.4, duration: 0.95 }}], repeat: 3, ease: "power1.out" }}, {T(at("to", 30.5) + 0.2 + dt)});')
js.append(f'tl.to("#hAv", {{ color: "{CYAN}", duration: 0.2 }}, {T(at("available,") - 0.05)});')
pop("#hBtn", at("tap") - 0.1, 0.4, 0.4, "back.out(2.6)")
js.append(f'tl.to("#hBtn", {{ scale: 1.06, duration: 0.35, yoyo: true, repeat: 7, ease: "sine.inOut" }}, {T(at("tap") + 0.35)});')
js.append(f'tl.to("#hHand", {{ y: 14, duration: 0.25, yoyo: true, repeat: 11, ease: "sine.inOut" }}, {T(at("tap") + 0.3)});')
sweep("#hBtn", at("below,") - 0.05, 0.7)
pop("#h1", at("send") - 0.08, 0.32, 0.5)
draw("#hArr path", at("details") + 0.1, 0.3, 140); show("#hArr")
pop("#h2", at("quick") - 0.15, 0.36, 0.4, "back.out(3)")
js.append(f'tl.to("#hPh", {{ rotation: 18, duration: 0.07, yoyo: true, repeat: 7, ease: "none" }}, {T(at("call", 30) + 0.05)});')

# ---------- captions (plain JoeyMade style) ----------
for gi, (s, e, c) in enumerate(SUB):
    over.append(f'<div class="sub" id="s{gi}"><p>{esc(" ".join(w["text"] for w in c))}</p></div>')
    js.append(f'tl.set("#s{gi}", {{ opacity: 0 }}, 0); tl.set("#s{gi}", {{ opacity: 1 }}, {T(s)}); tl.set("#s{gi}", {{ opacity: 0 }}, {T(e)});')
js.append(f'tl.set({{}}, {{}}, {T(TOTAL)});')

css = f"""
* {{ margin:0; padding:0; box-sizing:border-box; }}
html, body {{ width:{W}px; height:{H}px; overflow:hidden; background:transparent; }}
#root {{ position:relative; width:100%; height:100%; overflow:hidden; background:transparent; font-family:'Montserrat', sans-serif; }}
.zone {{ position:absolute; left:0; right:0; top:248px; display:flex; flex-direction:column; align-items:center; gap:14px; opacity:0; }}
.zone.abs {{ display:block; height:340px; }}
.row {{ display:flex; align-items:center; gap:18px; }}
.pill {{ font-weight:900; font-size:34px; letter-spacing:3px; color:#fff; background:linear-gradient(90deg,{P1},{P2}); padding:10px 30px; border-radius:999px;
  border:4px solid {INK}; box-shadow:0 8px 0 {INK}, 0 0 30px rgba(168,85,247,.55); }}
.pill.bad {{ background:linear-gradient(90deg,#b91c1c,{BAD}); box-shadow:0 8px 0 {INK}, 0 0 30px rgba(239,68,68,.5); }}
.pill.good {{ background:linear-gradient(90deg,{P1},{P2}); }}
.chip {{ position:relative; font-weight:900; font-size:44px; color:#fff; background:rgba(10,10,15,.92); border:4px solid {P2}; border-radius:24px;
  padding:12px 26px 14px; box-shadow:0 8px 0 {P1}, 0 14px 30px rgba(0,0,0,.35); white-space:nowrap; }}
.chip.big {{ font-size:64px; padding:10px 30px 14px; }}
.arr {{ width:90px; height:40px; opacity:0; }}
.arr path {{ fill:none; stroke:{INK}; stroke-width:9; stroke-linecap:round; stroke-linejoin:round; }}
.card {{ position:relative; overflow:hidden; background:rgba(10,10,15,.93); border:4px solid {P2}; border-radius:34px;
  box-shadow:0 0 0 6px rgba(124,58,237,.28), 0 12px 0 {P1}, 0 24px 50px rgba(0,0,0,.4); }}
.shine {{ position:absolute; top:-20%; bottom:-20%; left:0; width:45%; background:linear-gradient(100deg,transparent,rgba(255,255,255,.28),transparent);
  transform:translateX(-120%); pointer-events:none; }}
.hero {{ display:flex; align-items:center; gap:28px; padding:6px 44px 10px; }}
.num {{ font-weight:900; font-size:140px; line-height:1; color:{CYAN}; letter-spacing:-6px; text-shadow:0 0 30px rgba(42,255,240,.45); min-width:190px; text-align:center; }}
.lab {{ font-weight:900; font-size:48px; line-height:1.05; color:#fff; letter-spacing:1px; }}
.stamp {{ font-weight:900; font-size:72px; color:#fff; -webkit-text-stroke:10px {INK}; paint-order:stroke fill; letter-spacing:-1px; }}
.grid {{ display:flex; flex-wrap:wrap; gap:12px 14px; justify-content:center; max-width:900px; }}
.chip.job {{ font-size:36px; padding:8px 22px 10px; display:flex; align-items:center; gap:12px; }}
.ic {{ font-size:36px; }}
.chip.dud {{ font-size:56px; border-color:#9ca3af; box-shadow:0 8px 0 #4b5563; }}
.slash {{ position:absolute; left:-4%; right:-4%; top:50%; height:14px; margin-top:-7px; background:{BAD}; border-radius:8px; transform-origin:left center; box-shadow:0 3px 0 {INK}; }}
.line {{ font-weight:900; font-size:52px; color:#fff; -webkit-text-stroke:9px {INK}; paint-order:stroke fill; }}
.line b {{ display:inline-block; color:{CYAN}; }}
.list {{ padding:18px 40px 20px; display:flex; flex-direction:column; gap:10px; min-width:700px; }}
.ltitle {{ font-weight:900; font-size:34px; letter-spacing:3px; color:{P2}; }}
.li {{ font-weight:900; font-size:50px; color:#fff; display:flex; align-items:center; gap:22px; }}
.box {{ width:54px; height:54px; border-radius:14px; border:4px solid {P2}; background:rgba(124,58,237,.25); display:flex; align-items:center; justify-content:center; flex:none; }}
.ck {{ width:44px; height:44px; }}
.ck path {{ fill:none; stroke:{OK}; stroke-width:7; stroke-linecap:round; stroke-linejoin:round; }}
.rec {{ font-weight:800; font-size:38px; color:#fff; background:rgba(10,10,15,.92); border:3px solid {BAD}; border-radius:999px; padding:10px 28px; display:flex; align-items:center; gap:14px; }}
.rec b {{ color:{BAD}; letter-spacing:2px; }}
.dot {{ width:24px; height:24px; border-radius:50%; background:{BAD}; box-shadow:0 0 16px {BAD}; }}
#eCard {{ flex-direction:column; gap:0; padding:18px 70px 30px; }}
.elab {{ font-weight:900; font-size:44px; letter-spacing:8px; color:{P2}; }}
.erow {{ display:flex; align-items:baseline; gap:18px; }}
.eper {{ font-weight:900; font-size:64px; color:#fff; }}
.bar {{ width:520px; height:24px; border-radius:12px; background:rgba(255,255,255,.12); overflow:hidden; margin-top:8px; }}
.fill {{ width:100%; height:100%; background:linear-gradient(90deg,{P1},{CYAN}); transform-origin:left center; }}
.fpill {{ position:absolute; top:0; left:50%; transform:translateX(-50%); }}
#fTag {{ left:0; right:0; margin:auto; width:max-content; transform:none; }}
.chart {{ position:absolute; top:84px; left:0; right:0; margin:auto; width:700px; height:200px; background:rgba(10,10,15,.9); border:4px solid {BAD}; border-radius:28px; padding:10px 30px; }}
.csvg {{ width:640px; height:150px; display:block; }}
.csvg .grid {{ stroke:rgba(255,255,255,.12); stroke-width:3; }}
.csvg .drop {{ fill:none; stroke:{BAD}; stroke-width:11; stroke-linecap:round; stroke-linejoin:round; }}
.csvg circle {{ fill:{BAD}; transform-origin:600px 152px; }}
.clab {{ position:absolute; left:0; right:0; bottom:-30px; margin:auto; width:max-content; font-weight:900; font-size:36px; color:#fff; background:{BAD}; border:4px solid {INK}; border-radius:999px; padding:6px 24px; }}
.trow {{ position:absolute; top:110px; left:0; right:0; display:flex; justify-content:center; gap:18px; }}
.tr {{ font-size:96px; line-height:1; width:120px; text-align:center; }}
.gtitle {{ position:absolute; top:0; left:0; right:0; margin:auto; width:max-content; opacity:0; font-size:48px; }}
.region {{ position:absolute; top:255px; left:0; right:0; margin:auto; width:max-content; font-weight:900; font-size:64px; color:#fff; -webkit-text-stroke:10px {INK}; paint-order:stroke fill; }}
.q {{ display:flex; align-items:center; gap:20px; padding:18px 40px; font-weight:900; font-size:54px; color:#fff; }}
.q b {{ color:#fff; }}
.pin {{ position:relative; font-size:60px; display:inline-flex; align-items:center; justify-content:center; width:70px; }}
.ring {{ position:absolute; left:50%; top:50%; width:70px; height:70px; margin:-35px 0 0 -35px; border-radius:50%; border:4px solid {CYAN}; }}
.btn {{ position:relative; overflow:hidden; font-weight:900; font-size:50px; color:#fff; background:linear-gradient(90deg,{P1},{P2}); border:5px solid {INK};
  border-radius:999px; padding:18px 44px; box-shadow:0 10px 0 {INK}, 0 0 40px rgba(168,85,247,.7); white-space:nowrap; }}
.hand {{ display:inline-block; }}
.steps {{ gap:10px; }}
.chip.step {{ font-size:42px; }}
.chip.hot {{ border-color:{CYAN}; box-shadow:0 8px 0 #0e9f96, 0 0 30px rgba(42,255,240,.45); }}
.chip.hot span {{ display:inline-block; }}
.arr.sm {{ width:70px; }}
.sub {{ position:absolute; left:40px; right:40px; top:1400px; height:160px; display:flex; align-items:center; justify-content:center; opacity:0; }}
.sub p {{ font-weight:900; font-size:66px; line-height:1.12; color:#fff; text-align:center; white-space:nowrap; -webkit-text-stroke:11px #000; paint-order:stroke fill; }}
"""
open("index.html", "w").write(f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={W}, height={H}" />
    <title>LeadHive Handy ad overlay</title>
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
for s, e, c in SUB: print(f"{s:6.2f}-{e:6.2f} [{len(' '.join(w['text'] for w in c)):2d}] {' '.join(w['text'] for w in c)}")
