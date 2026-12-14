#!/usr/bin/env python3
"""LeadHive 'All trades' ad overlay.
Talking-head parts: plain JoeyMade captions + LeadHive cards in the wall space above Joe's head.
Screen parts (stabilised + punched-in by zoom.py): tracked highlight rings, tap ripples and labels drawn in the
reference-frame coordinates of each shot inside a 'stage' that follows the same per-frame zoom (xform.json),
plus a full call-tracking flow animation and Google Ads callouts. No cuts; times are source seconds."""
import json, html
W, H, FPS = 1080, 1920, 30
TOTAL = 1351 / 30
P1, P2, INK, CYAN, OK, BAD, GOLD = "#7c3aed", "#a855f7", "#0a0a0f", "#2afff0", "#22c55e", "#ef4444", "#facc15"
esc = lambda s: html.escape(s, quote=True)
def T(x): return f"{x:.3f}"

# ---------- words + literal-wording fixes ----------
FIX = {(6.8, "Lead"): "LeadHive.", (7.04, "Hive."): None, (14.64, "Sparky,"): "sparky,", (15.36, "Roofer,"): "roofer,",
       (16.16, "Handyman,"): "handyman,", (16.96, "Glazier,"): "glazier,", (18.72, "you're"): "You're",
       (23.2, "Manama"): "Manawatū", (23.68, "Too"): None, (24.8, "Todonga"): "Tauranga", (26.32, "Plumber"): "plumber",
       (34.61, "ads."): "Ads.", (35.81, "Plumber"): "plumber", (36.21, "and"): "in"}
words = []
for w, t in json.load(open("words.json")):
    k = (round(t, 2), w)
    if k in FIX:
        if FIX[k] is None: continue
        w = FIX[k]
    words.append(dict(text=w, t=round(max(t, 0.05), 3)))
def at(w, after=0.0):
    w = w.lower().strip(",.?!")
    return next(x["t"] for x in words if x["text"].lower().strip(",.?!") == w and x["t"] >= after)

STARTS = [0.24, 0.80, 1.52, 2.16, 3.12, 3.76, 4.40, 5.52, 6.48, 7.44, 8.00, 8.88, 9.52, 10.00, 10.80, 11.84, 12.64, 13.52, 14.40,
          15.20, 16.00, 16.80, 17.60, 18.08, 18.72, 19.76, 20.48, 21.28, 21.68, 22.32, 22.96, 24.00, 24.56, 25.44, 26.08, 26.80,
          27.44, 28.64, 29.28, 29.84, 30.16, 30.80, 31.36, 32.00, 32.64, 33.49, 34.21, 34.93, 35.41, 36.21, 36.93, 37.57, 38.29,
          38.69, 39.41, 39.89, 40.77, 41.41, 42.21, 42.53, 43.25, 44.13]
chunks = []
for w in words:
    if not chunks or any(abs(w["t"] - x) < 0.005 for x in STARTS): chunks.append([w])
    else: chunks[-1].append(w)
SUB = []
for ci, c in enumerate(chunks):
    s = c[0]["t"] - 0.04; nx = chunks[ci + 1][0]["t"] - 0.04 if ci + 1 < len(chunks) else TOTAL
    SUB.append((max(0, s), min(nx, c[-1]["t"] + 0.9) if ci + 1 < len(chunks) else TOTAL, c))

over, js = [], []
def pop(sel, a, d=0.36, s0=0.6, ease="back.out(2.2)", y=0):
    js.append(f'tl.set("{sel}", {{ opacity: 0, scale: {s0}, y: {y} }}, 0);')
    js.append(f'tl.to("{sel}", {{ opacity: 1, scale: 1, y: 0, duration: {d}, ease: "{ease}" }}, {T(a)});')
def slide(sel, a, x=-80, d=0.32):
    js.append(f'tl.set("{sel}", {{ opacity: 0, x: {x} }}, 0);')
    js.append(f'tl.to("{sel}", {{ opacity: 1, x: 0, duration: {d}, ease: "back.out(1.8)" }}, {T(a)});')
def fade(sel, b, d=0.2):
    js.append(f'tl.to("{sel}", {{ opacity: 0, duration: {d}, ease: "power2.in" }}, {T(b - d)});')
def out(sel, b, d=0.2):
    js.append(f'tl.to("{sel}", {{ opacity: 0, scale: 0.9, y: -16, duration: {d}, ease: "power2.in" }}, {T(b - d)});')
    js.append(f'tl.set("{sel}", {{ visibility: "hidden" }}, {T(b)});')
def show(sel, a=0): js.append(f'tl.set("{sel}", {{ opacity: 1 }}, {T(a)});')
def pulse(sel, a, n=3, s=1.06, d=0.3):
    js.append(f'tl.to("{sel}", {{ scale: {s}, duration: {d}, yoyo: true, repeat: {n * 2 - 1}, ease: "sine.inOut" }}, {T(a)});')
def draw(sel, a, d=0.3, L=80):
    js.append(f'tl.set("{sel}", {{ strokeDasharray: {L}, strokeDashoffset: {L} }}, 0);')
    js.append(f'tl.to("{sel}", {{ strokeDashoffset: 0, duration: {d}, ease: "power2.out" }}, {T(a)});')
def stamp(sel, a, r=-4):
    js.append(f'tl.set("{sel}", {{ opacity: 0, scale: 2.2, rotation: {r - 8} }}, 0);')
    js.append(f'tl.to("{sel}", {{ opacity: 1, scale: 1, rotation: {r}, duration: 0.28, ease: "power4.in" }}, {T(a)});')
def typeon(el, text, a, b):  # deterministic typing via a tweened counter
    js.append(f'tl.set("#{el}", {{ textContent: "" }}, 0);')
    js.append(f'(() => {{ const o = {{ v: 0 }}, s = {json.dumps(text)}; tl.to(o, {{ v: s.length, duration: {b - a:.3f}, ease: "none", onUpdate: () => {{ document.getElementById("{el}").textContent = s.slice(0, Math.round(o.v)); }} }}, {T(a)}); }})();')

# ---------- STAGES: per-frame transform from zoom.py (reference coords -> output) ----------
XF = {int(k): v for k, v in json.load(open("xform.json")).items()}
STG = {}
for f in sorted(XF):
    key, z, tx, ty = XF[f]; STG.setdefault(key, []).append((f, z, tx, ty))
stage_html = {k: [] for k in STG}
for key, fr in STG.items():
    js.append(f'tl.set("#stg-{key}", {{ transformOrigin: "0 0", opacity: 0 }}, 0);')
    js.append(f'tl.set("#stg-{key}", {{ opacity: 1 }}, {T((fr[0][0] - 0.5) / FPS)});')
    for f, z, tx, ty in fr:
        js.append(f'tl.set("#stg-{key}", {{ x: {tx:.2f}, y: {ty:.2f}, scale: {z:.5f} }}, {T(max(0, (f - 0.5) / FPS))});')
    js.append(f'tl.set("#stg-{key}", {{ opacity: 0 }}, {T((fr[-1][0] + 0.5) / FPS)});')
def ring(key, rid, x0, y0, x1, y1, a, color=P2, rad=16, pad=8):
    stage_html[key].append(f'<div class="ring" id="{rid}" style="left:{x0 - pad}px;top:{y0 - pad}px;width:{x1 - x0 + 2 * pad}px;height:{y1 - y0 + 2 * pad}px;border-color:{color};border-radius:{rad}px;box-shadow:0 0 0 3px rgba(0,0,0,.35), 0 0 26px {color};"></div>')
    js.append(f'tl.set("#{rid}", {{ opacity: 0, scale: 1.18 }}, 0);')
    js.append(f'tl.to("#{rid}", {{ opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)" }}, {T(a)});')
    js.append(f'tl.to("#{rid}", {{ scale: 1.025, duration: 0.35, yoyo: true, repeat: 3, ease: "sine.inOut" }}, {T(a + 0.3)});')
def label(key, lid, x, y, text, a, cls="", anchor="left"):
    tr = "translate(-50%,0)" if anchor == "center" else ("translate(-100%,0)" if anchor == "right" else "none")
    stage_html[key].append(f'<div class="lbl {cls}" id="{lid}" style="left:{x}px;top:{y}px;"><div style="transform:{tr}">{text}</div></div>')
    pop(f"#{lid}", a, 0.32, 0.5, "back.out(2.6)")
def tap(key, tid, x, y, a, n=2):
    stage_html[key].append(f'<div class="tap" data-layout-ignore id="{tid}" style="left:{x}px;top:{y}px;"><span class="tr1" id="{tid}a"></span><span class="tr1" id="{tid}b"></span><span class="fing" id="{tid}f">👆</span></div>')
    js.append(f'tl.set("#{tid}", {{ opacity: 0 }}, 0); tl.set("#{tid}", {{ opacity: 1 }}, {T(a)});')
    js.append(f'tl.set("#{tid}f", {{ y: 40, opacity: 0 }}, 0);')
    js.append(f'tl.to("#{tid}f", {{ y: 0, opacity: 1, duration: 0.2, ease: "power2.out" }}, {T(a)});')
    for i in range(n):
        b = a + 0.22 + i * 0.42
        js.append(f'tl.to("#{tid}f", {{ scale: 0.82, duration: 0.08, yoyo: true, repeat: 1 }}, {T(b)});')
        for r, dt in (("a", 0), ("b", 0.12)):
            js.append(f'tl.fromTo("#{tid}{r}", {{ scale: 0.2, opacity: 0.95 }}, {{ scale: 2.6, opacity: 0, duration: 0.38, ease: "power2.out", immediateRender: false }}, {T(b + dt)});')
    js.append(f'tl.set("#{tid}a", {{ opacity: 0 }}, 0); tl.set("#{tid}b", {{ opacity: 0 }}, 0);')
    js.append(f'tl.to("#{tid}f", {{ opacity: 0, duration: 0.2 }}, {T(a + 0.3 + n * 0.42)});')

# ---------- top step banner during screen parts ----------
for sid, txt, a, b in (("st1", "STEP 1 · LANDING PAGE", at("firstly") - 0.05, 28.38), ("st2", "STEP 2 · CALL TRACKING", 28.45, 33.65),
                       ("st3", "STEP 3 · GOOGLE ADS", 33.7, 39.41)):
    over.append(f'<div class="step" id="{sid}"><span>{txt.split(" · ")[0]}</span>{txt.split(" · ")[1]}</div>')
    js.append(f'tl.set("#{sid}", {{ opacity: 0, y: -60 }}, 0);')
    js.append(f'tl.to("#{sid}", {{ opacity: 1, y: 0, duration: 0.35, ease: "back.out(2)" }}, {T(a)});')
    js.append(f'tl.to("#{sid}", {{ opacity: 0, y: -40, duration: 0.15 }}, {T(b - 0.15)});')

# ---------- LP1 electrician (ref coords) ----------
ring("lp1", "l1call", 227, 900, 837, 1016, at("landing") - 0.45, CYAN, 14)
tap("lp1", "l1tap", 690, 985, at("landing") - 0.2)
label("lp1", "l1callL", 532, 1018, "📞 BIG tap-to-call button", at("landing") - 0.3, "cy", "center")
ring("lp1", "l1head", 222, 676, 702, 792, at("here's") - 0.05, P2, 12)
label("lp1", "l1headL", 840, 630, "🎯 Says exactly what they need", at("here's") + 0.05, "", "right")
ring("lp1", "l1trust", 227, 1073, 840, 1147, at("manawatū") + 0.25, GOLD, 12, 6)
label("lp1", "l1trustL", 532, 1150, "⭐ Trust at a glance", at("manawatū") + 0.35, "gd", "center")
ring("lp1", "l1stick", 227, 1396, 843, 1456, at("electrician.") - 0.15, CYAN, 12, 6)
label("lp1", "l1stickL", 532, 1338, "📌 Call button stays on screen", at("electrician.") - 0.05, "cy", "center")
tap("lp1", "l1tap2", 640, 1440, at("electrician.") + 0.2, 1)

# ---------- LP2 handyman: call + quote form ----------
ring("lp2", "l2call", 227, 903, 835, 1017, 24.62, CYAN, 14)
label("lp2", "l2callL", 840, 852, "📞 Call for a quote", 24.7, "cy", "right")
ring("lp2", "l2quote", 227, 1029, 835, 1091, at("tauranga") + 0.15, P2, 14)
tap("lp2", "l2tap", 700, 1078, at("tauranga") + 0.2, 1)
stage_html["lp2"].append('''<div class="form" id="l2form">
  <div class="ftitle">📝 Quote form · 3 quick fields</div>
  <div class="fld"><span class="fl">Name</span><span class="fv" id="fv1"></span></div>
  <div class="fld"><span class="fl">Phone</span><span class="fv" id="fv2"></span></div>
  <div class="fld"><span class="fl">The job</span><span class="fv" id="fv3"></span></div>
  <div class="fbtn" id="fbtn">Send ➜</div>
</div>''')
fa = at("tauranga") + 0.45
pop("#l2form", fa, 0.34, 0.5, "back.out(2)", -60)
typeon("fv1", "Sarah", fa + 0.3, fa + 0.55)
typeon("fv2", "021 555 0123", fa + 0.55, fa + 0.9)
typeon("fv3", "Fix deck boards", fa + 0.9, fa + 1.2)
js.append(f'tl.to("#fbtn", {{ scale: 0.9, duration: 0.08, yoyo: true, repeat: 1 }}, {T(fa + 1.25)});')
js.append(f'tl.to("#fbtn", {{ backgroundColor: "{OK}", duration: 0.1 }}, {T(fa + 1.3)});')
js.append(f'tl.set("#fbtn", {{ textContent: "Sent ✓" }}, {T(fa + 1.3)});')

# ---------- LP3 plumber ----------
ring("lp3", "l3call", 209, 863, 823, 977, 26.33, CYAN, 14)
tap("lp3", "l3tap", 660, 950, 26.45, 2)
label("lp3", "l3callL", 516, 980, "📞 1 tap → straight to the plumber", 26.45, "cy", "center")
ring("lp3", "l3trust", 209, 1036, 823, 1104, at("christchurch") + 0.15, GOLD, 12, 6)
label("lp3", "l3trustL", 823, 1108, "⭐ Reviews · arrival time · 24/7", at("christchurch") + 0.25, "gd", "right")
ring("lp3", "l3price", 209, 1124, 823, 1223, at("example.", 27) + 0.05, OK, 12, 6)
label("lp3", "l3priceL", 516, 1228, "💲 Price up front, no surprises", at("example.", 27) + 0.15, "ok", "center")
over.append('<div class="scrim" id="scrim2"></div>')
js.append('tl.set("#scrim2", { opacity: 0 }, 0);'); js.append('tl.to("#scrim2", { opacity: 0.85, duration: 0.2 }, 27.75);'); fade("#scrim2", 28.38, 0.12)
over.append('''<div class="conv" id="conv"><div class="cv1">SIMPLE · FAST · CLEAR</div><div class="cv2">Converts better<br>than a website 📈</div></div>''')
stamp("#conv", 27.85, -3); fade("#conv", 28.38, 0.12)

# ---------- NIM: call tracking ----------
ring("nim", "nrow", 344, 1025, 742, 1069, at("then", 28) + 0.1, CYAN, 10, 6)
label("nim", "nrowL", 542, 1078, "Every client gets their own tracking number", at("then", 28) + 0.25, "cy", "center")
over.append(f'''<div class="scrim" id="scrim" data-layout-ignore></div>
<div class="ct" id="ct">
  <div class="cttl" id="cttl">📞 HOW CALL TRACKING WORKS</div>
  <div class="node" id="n1"><span class="nic" id="n1i">📱</span><div><b>Customer taps call</b><small>from your ad or landing page</small></div></div>
  <div class="link"><svg viewBox="0 0 20 90"><path id="k1" d="M10 2 V88"/></svg><span class="pkt" id="p1"></span></div>
  <div class="node mid" id="n2"><span class="nic">☎️</span><div><b>Your tracking number</b><small>03 669 5898</small></div></div>
  <div class="link"><svg viewBox="0 0 20 90"><path id="k2" d="M10 2 V88"/></svg><span class="pkt" id="p2"></span></div>
  <div class="node hot" id="n3"><span class="nic" id="n3i">📲</span><div><b>Rings YOUR mobile</b><small>you answer like normal</small></div></div>
  <div class="log" id="log">
    <div class="lrow" id="lr1"><span class="tk">✓</span><b>TRACKED</b><span class="lm">Google Ads · Christchurch · 2m 14s</span></div>
    <div class="lrow" id="lr2"><span class="rec" id="recd"></span><b class="rd">RECORDED</b><span class="wave">{"".join(f'<i id="wb{i}"></i>' for i in range(16))}</span></div>
  </div>
</div>''')
ta = at("so", 30)
js.append('tl.set("#scrim", { opacity: 0 }, 0);'); fade("#nrowL", ta - 0.2, 0.2); fade("#nrow", ta - 0.2, 0.2)
js.append(f'tl.to("#scrim", {{ opacity: 1, duration: 0.3 }}, {T(ta - 0.35)});')
show("#ct")
pop("#cttl", ta - 0.3, 0.32, 0.6)
pop("#n1", ta - 0.05, 0.32, 0.6)
js.append(f'tl.to("#n1i", {{ rotation: 14, duration: 0.06, yoyo: true, repeat: 5 }}, {T(ta + 0.15)});')
for k, pkt, a in (("k1", "p1", at("call", 30) - 0.1), ("k2", "p2", at("through") + 0.05)):
    draw(f"#{k}", a, 0.35, 90)
    js.append(f'tl.set("#{pkt}", {{ opacity: 0, y: 0 }}, 0);')
    js.append(f'tl.to("#{pkt}", {{ keyframes: [{{ opacity: 1, duration: 0.05 }}, {{ y: 80, duration: 0.4, ease: "power1.inOut" }}, {{ opacity: 0, duration: 0.05 }}] }}, {T(a)});')
pop("#n2", at("call", 30) + 0.2, 0.32, 0.6)
pop("#n3", at("mobile") - 0.15, 0.34, 0.6)
js.append(f'tl.to("#n3i", {{ rotation: 16, duration: 0.06, yoyo: true, repeat: 9, ease: "none" }}, {T(at("mobile") + 0.15)});')
js.append(f'tl.to("#n3", {{ boxShadow: "0 0 0 6px rgba(42,255,240,.35), 0 0 46px rgba(42,255,240,.8)", duration: 0.25, yoyo: true, repeat: 3 }}, {T(at("mobile") + 0.1)});')
pop("#log", at("tracked") - 0.25, 0.3, 0.7)
slide("#lr1", at("tracked") - 0.15, -60)
slide("#lr2", at("recorded.") - 0.12, -60)
js.append(f'tl.to("#recd", {{ opacity: 0.2, duration: 0.25, yoyo: true, repeat: 3 }}, {T(at("recorded.") + 0.1)});')
for i in range(16):
    hs = [0.3, 0.9, 0.5, 1.0, 0.4, 0.8, 0.6, 0.95, 0.35, 0.7, 1.0, 0.45, 0.85, 0.5, 0.75, 0.4]
    js.append(f'tl.set("#wb{i}", {{ scaleY: 0.15 }}, 0);')
    js.append(f'tl.to("#wb{i}", {{ scaleY: {hs[i]}, duration: 0.14, yoyo: true, repeat: 5, ease: "sine.inOut" }}, {T(at("recorded.") + i * 0.025)});')
fade("#ct", 33.62, 0.18); fade("#scrim", 33.65, 0.18)

# ---------- GADS: search + the ad, as big as possible ----------
ring("gads", "gsearch", 133, 529, 1010, 596, at("searches") - 0.1, CYAN, 34, 6)
stage_html["gads"].append('<div class="sbox" id="sbox"><span class="sic">🔍</span><span id="stype"></span><span class="caret" id="caret"></span></div>')
pop("#sbox", at("searches") - 0.05, 0.25, 0.9)
typeon("stype", "plumber christchurch", at("plumber", 35) - 0.05, at("christchurch", 36) + 0.4)
js.append(f'tl.to("#caret", {{ opacity: 0, duration: 0.01, yoyo: true, repeat: 9, repeatDelay: 0.18 }}, {T(at("searches"))});')
fade("#sbox", 37.0, 0.2); fade("#gsearch", 37.0, 0.2)
ring("gads", "gad", 169, 1087, 960, 1453, 37.1, CYAN, 18, 8)
stage_html["gads"].append('<div class="badge1" id="b1">🥇 #1 ON GOOGLE</div>')
stamp("#b1", at("first", 37) - 0.1, -3)
stage_html["gads"].append('<svg class="uline" viewBox="0 0 590 20"><path id="gul" d="M4 12 Q150 4 300 11 T586 10"/></svg>')
draw("#gul", at("one", 37.8), 0.4, 640)
ring("gads", "gcall", 187, 1400, 315, 1443, at("comes") - 0.05, CYAN, 22, 5)
tap("gads", "gtap", 290, 1440, at("comes") + 0.05, 2)
label("gads", "gcallL", 335, 1402, "📞 Call button right in the ad", at("comes"), "cy")
over.append('<div class="you" id="you">THAT\'S YOU ✅</div>')
stamp("#you", at("yours.") - 0.12, -4); fade("#you", 39.41, 0.15)

# ---------- talking-head cards (wall space above head, y 90-340) ----------
over.append('''<div class="zone" id="zA">
  <div class="pill" id="aT">👷 TRADIES</div>
  <div class="row"><div class="chip" id="a1">🆕 Just started</div><div class="chip" id="a2">👥 Small team</div></div>
  <div class="chip" id="a3">❄️ Slow after winter</div>
</div>
<div class="zone" id="zA2"><div class="big" id="aY">This one's for you 👊</div></div>''')
show("#zA"); pop("#aT", 0.2, 0.36, 0.4, "back.out(3)")
pop("#a1", at("started") - 0.1, 0.32, 0.4); pop("#a2", at("small") - 0.1, 0.32, 0.4); pop("#a3", at("slow") - 0.1, 0.32, 0.4)
out("#zA", at("this") - 0.02); show("#zA2"); stamp("#aY", at("this"), -3); out("#zA2", 6.43)
over.append('''<div class="zone" id="zB" data-layout-allow-overlap>
  <div class="brand" id="bL"><span class="hex">⬢</span>Lead<b>Hive</b></div>
  <div class="sub2" id="bS">Marketing agency <span id="bT">for tradies 🔨</span></div>
  <div class="row"><div class="chip" id="bNZ">🇳🇿 New Zealand</div><div class="chip" id="bAU">🇦🇺 Australia</div></div>
</div>
<div class="zone" id="zB2"><div class="pill" id="bH">This is how it works 👇</div></div>''')
show("#zB"); pop("#bL", at("leadhive.") - 0.1, 0.4, 0.4, "back.out(2.6)")
pop("#bS", at("marketing") - 0.08, 0.3, 0.6)
js.append('tl.set("#bT", { opacity: 0 }, 0);'); js.append(f'tl.to("#bT", {{ opacity: 1, duration: 0.2 }}, {T(at("tradies.", 9) - 0.15)});')
pop("#bNZ", at("new", 8) - 0.08, 0.3, 0.4); pop("#bAU", at("australia") - 0.08, 0.3, 0.4)
out("#zB", at("this", 10) - 0.02); show("#zB2"); pop("#bH", at("this", 10), 0.3, 0.5); out("#zB2", 11.72)
trades = (("plumber,", "🔧 Plumber"), ("sparky,", "⚡ Sparky"), ("roofer,", "🏠 Roofer"), ("handyman,", "🔨 Handyman"), ("glazier,", "🪟 Glazier"), ("whatever", "➕ Your trade"))
over.append(f'''<div class="zone" id="zC">
  <div class="pill" id="cT">📍 1 TRADE PER REGION</div>
  <div class="grid">{"".join(f'<div class="chip sm" id="c{i}">{t}</div>' for i, (_, t) in enumerate(trades))}</div>
</div>
<div class="zone" id="zC2"><div class="big" id="cY">You're the only one 🔒</div><div class="pill" id="cR">in your region 📍</div></div>''')
show("#zC"); pop("#cT", at("one", 12) - 0.1, 0.36, 0.4, "back.out(3)")
for i, (w, _) in enumerate(trades): pop(f"#c{i}", at(w) - 0.12, 0.3, 0.3, "back.out(2.6)", 24)
out("#zC", at("you're") - 0.02); show("#zC2"); stamp("#cY", at("only", 18.8) - 0.1, -3); pop("#cR", at("region.", 20) - 0.15, 0.3, 0.5)
out("#zC2", 21.15)
over.append(f'''<div class="zone" id="zD">
  <div class="pill" id="dT">Seeing this ad? 👀</div>
  <div class="row"><div class="chip" id="d1">Your trade <span class="g">✓</span></div><div class="chip" id="d2">Your region <span class="g">✓</span></div></div>
  <div class="avail" id="dA">AVAILABLE ✅</div>
</div>
<div class="zone" id="zD2">
  <div class="btn" id="dB"><div class="shine"></div>👇 CLICK THE LINK BELOW</div>
  <div class="row"><div class="chip sm" id="e1">📝 Fill out the form</div><svg class="arr" viewBox="0 0 90 40"><path id="eA" d="M4 20 H78 M62 6 L80 20 L62 34"/></svg><div class="chip sm hot" id="e2">🚀 We set you up</div></div>
</div>''')
show("#zD"); pop("#dT", at("if", 39) - 0.02, 0.32, 0.5)
pop("#d1", at("trade", 40) - 0.1, 0.3, 0.4, "back.out(2.6)"); pop("#d2", at("region's", 41) - 0.1, 0.3, 0.4, "back.out(2.6)")
stamp("#dA", at("available.") - 0.12, -3)
out("#zD", at("so", 42) + 0.1); show("#zD2")
pop("#dB", at("click") - 0.08, 0.36, 0.4, "back.out(2.6)"); pulse("#dB", at("click") + 0.35, 4, 1.05, 0.28)
js.append(f'tl.fromTo("#dB .shine", {{ xPercent: -120 }}, {{ xPercent: 240, duration: 0.7, ease: "power2.inOut", immediateRender: true }}, {T(at("below,") - 0.05)});')
pop("#e1", at("fill") - 0.08, 0.3, 0.5); draw("#eA", at("form") + 0.05, 0.25, 140)
pop("#e2", at("set", 44) - 0.2, 0.32, 0.4, "back.out(3)")

# ---------- captions ----------
for gi, (s, e, c) in enumerate(SUB):
    over.append(f'<div class="sub" id="s{gi}"><p>{esc(" ".join(w["text"] for w in c))}</p></div>')
    js.append(f'tl.set("#s{gi}", {{ opacity: 0 }}, 0); tl.set("#s{gi}", {{ opacity: 1 }}, {T(s)}); tl.set("#s{gi}", {{ opacity: 0 }}, {T(e)});')
js.append(f'tl.set({{}}, {{}}, {T(TOTAL)});')

stages = "\n".join(f'<div class="stage" id="stg-{k}">' + "".join(v) + "</div>" for k, v in stage_html.items())
css = f"""
* {{ margin:0; padding:0; box-sizing:border-box; }}
html, body {{ width:{W}px; height:{H}px; overflow:hidden; background:transparent; }}
#root {{ position:relative; width:100%; height:100%; overflow:hidden; background:transparent; font-family:'Montserrat', sans-serif; }}
.stage {{ position:absolute; left:0; top:0; width:{W}px; height:{H}px; opacity:0; }}
.ring {{ position:absolute; border:5px solid; opacity:0; }}
.lbl {{ position:absolute; opacity:0; white-space:nowrap; }}
.lbl > div {{ font-weight:900; font-size:25px; color:#fff; background:rgba(10,10,15,.94); border:3px solid {P2}; border-radius:999px; padding:5px 16px 6px; box-shadow:0 4px 0 {P1}; }}
.lbl.cy > div {{ border-color:{CYAN}; box-shadow:0 4px 0 #0e9f96, 0 0 18px rgba(42,255,240,.5); }}
.lbl.gd > div {{ border-color:{GOLD}; box-shadow:0 4px 0 #a16207; }}
.lbl.ok > div {{ border-color:{OK}; box-shadow:0 4px 0 #15803d; }}
.tap {{ position:absolute; width:0; height:0; opacity:0; }}
.tr1 {{ position:absolute; left:-30px; top:-30px; width:60px; height:60px; border-radius:50%; border:5px solid #fff; box-shadow:0 0 12px rgba(0,0,0,.5); opacity:0; }}
.fing {{ position:absolute; left:-18px; top:-6px; font-size:46px; filter:drop-shadow(0 3px 4px rgba(0,0,0,.5)); }}
.form {{ position:absolute; left:262px; top:1104px; width:540px; background:#fff; border:4px solid {P2}; border-radius:20px; padding:14px 18px 16px;
  box-shadow:0 0 0 5px rgba(124,58,237,.25), 0 16px 34px rgba(0,0,0,.35); opacity:0; display:flex; flex-direction:column; gap:8px; }}
.ftitle {{ font-weight:900; font-size:24px; color:{P1}; }}
.fld {{ display:flex; align-items:center; gap:10px; border:2px solid #d4d4d8; border-radius:10px; padding:6px 12px; height:42px; }}
.fl {{ font-weight:700; font-size:16px; color:#71717a; width:70px; flex:none; }}
.fv {{ font-weight:800; font-size:22px; color:#18181b; }}
.fbtn {{ align-self:stretch; text-align:center; font-weight:900; font-size:24px; color:#fff; background:linear-gradient(90deg,{P1},{P2}); border-radius:12px; padding:8px; }}
.step {{ position:absolute; top:44px; left:0; right:0; margin:auto; width:max-content; font-weight:900; font-size:34px; color:#fff; background:rgba(10,10,15,.94);
  border:4px solid {P2}; border-radius:999px; padding:10px 30px 10px 12px; box-shadow:0 8px 0 {P1}, 0 0 30px rgba(168,85,247,.55); display:flex; align-items:center; gap:16px; opacity:0; }}
.step span {{ background:linear-gradient(90deg,{P1},{P2}); border-radius:999px; padding:6px 18px; font-size:28px; letter-spacing:2px; }}
.conv {{ position:absolute; left:0; right:0; top:560px; margin:auto; width:max-content; text-align:center; background:rgba(10,10,15,.95); border:5px solid {CYAN};
  border-radius:36px; padding:22px 50px 30px; box-shadow:0 12px 0 #0e9f96, 0 0 60px rgba(42,255,240,.55); opacity:0; }}
.cv1 {{ font-weight:900; font-size:36px; letter-spacing:6px; color:{CYAN}; }}
.cv2 {{ font-weight:900; font-size:76px; line-height:1.05; color:#fff; margin-top:8px; }}
.scrim {{ position:absolute; inset:0; background:radial-gradient(ellipse at 50% 45%, rgba(10,10,15,.72), rgba(10,10,15,.88)); opacity:0; }}
.ct {{ position:absolute; left:70px; right:70px; top:170px; display:flex; flex-direction:column; align-items:center; opacity:0; }}
.cttl {{ font-weight:900; font-size:38px; letter-spacing:2px; color:#fff; background:linear-gradient(90deg,{P1},{P2}); border-radius:999px; padding:12px 30px; border:4px solid {INK};
  box-shadow:0 8px 0 {INK}, 0 0 30px rgba(168,85,247,.6); margin-bottom:26px; opacity:0; }}
.node {{ width:100%; display:flex; align-items:center; gap:26px; background:rgba(22,22,32,.96); border:4px solid {P2}; border-radius:30px; padding:20px 30px;
  box-shadow:0 10px 0 {P1}; opacity:0; }}
.node.mid {{ border-color:{GOLD}; box-shadow:0 10px 0 #a16207; }}
.node.hot {{ border-color:{CYAN}; box-shadow:0 10px 0 #0e9f96; }}
.nic {{ font-size:76px; line-height:1; display:inline-block; }}
.node b {{ display:block; font-weight:900; font-size:52px; color:#fff; line-height:1.1; }}
.node small {{ display:block; font-weight:700; font-size:32px; color:#c4b5fd; margin-top:4px; }}
.node.mid small {{ color:{GOLD}; font-weight:900; font-size:40px; letter-spacing:1px; }}
.link {{ position:relative; width:20px; height:90px; margin:6px 0; }}
.link svg {{ width:20px; height:90px; }}
.link path {{ fill:none; stroke:#fff; stroke-width:6; stroke-linecap:round; stroke-dasharray:4 0; }}
.pkt {{ position:absolute; left:-4px; top:0; width:28px; height:28px; border-radius:50%; background:{CYAN}; box-shadow:0 0 18px {CYAN}; opacity:0; }}
.log {{ width:100%; margin-top:30px; background:#fff; border-radius:26px; padding:18px 26px; display:flex; flex-direction:column; gap:14px; box-shadow:0 10px 0 {P1}; opacity:0; }}
.lrow {{ display:flex; align-items:center; gap:16px; font-size:30px; color:#18181b; opacity:0; white-space:nowrap; }}
.lrow b {{ font-weight:900; font-size:34px; color:#15803d; letter-spacing:1px; }}
.lrow b.rd {{ color:#dc2626; }}
.lm {{ font-weight:700; color:#52525b; font-size:28px; }}
.tk {{ width:44px; height:44px; border-radius:50%; background:{OK}; color:#fff; font-weight:900; display:flex; align-items:center; justify-content:center; font-size:30px; }}
.rec {{ width:30px; height:30px; margin:0 7px; border-radius:50%; background:#dc2626; box-shadow:0 0 14px #dc2626; }}
.wave {{ display:flex; align-items:center; gap:6px; height:50px; }}
.wave i {{ display:block; width:9px; height:50px; border-radius:5px; background:linear-gradient({P1},{P2}); }}
.sbox {{ position:absolute; left:198px; top:533px; width:808px; height:60px; border-radius:30px; background:#1f1f2b; border:2px solid #3f3f52; display:flex; align-items:center;
  gap:14px; padding:0 20px; font-family:Arial, sans-serif; font-size:30px; color:#fff; opacity:0; }}
.sic {{ font-size:26px; }}
.caret {{ width:3px; height:34px; background:{CYAN}; margin-left:-10px; }}
.badge1 {{ position:absolute; left:600px; top:1046px; font-weight:900; font-size:30px; color:{INK}; background:{GOLD}; border:4px solid {INK}; border-radius:999px;
  padding:6px 18px; box-shadow:0 5px 0 {INK}, 0 0 20px rgba(250,204,21,.7); opacity:0; white-space:nowrap; }}
.uline {{ position:absolute; left:186px; top:1214px; width:590px; height:20px; }}
.uline path {{ fill:none; stroke:{GOLD}; stroke-width:6; stroke-linecap:round; }}
.you {{ position:absolute; top:300px; left:0; right:0; margin:auto; width:max-content; font-weight:900; font-size:92px; color:#fff; -webkit-text-stroke:11px {INK};
  paint-order:stroke fill; opacity:0; text-shadow:0 0 40px rgba(42,255,240,.6); }}
.zone {{ position:absolute; left:0; right:0; top:92px; display:flex; flex-direction:column; align-items:center; gap:12px; opacity:0; }}
.row {{ display:flex; align-items:center; gap:14px; }}
.grid {{ display:flex; flex-wrap:wrap; gap:10px 12px; justify-content:center; max-width:960px; }}
.pill {{ font-weight:900; font-size:34px; letter-spacing:2px; color:#fff; background:linear-gradient(90deg,{P1},{P2}); padding:10px 30px; border-radius:999px;
  border:4px solid {INK}; box-shadow:0 8px 0 {INK}, 0 0 30px rgba(168,85,247,.55); white-space:nowrap; }}
.chip {{ position:relative; font-weight:900; font-size:40px; color:#fff; background:rgba(10,10,15,.92); border:4px solid {P2}; border-radius:22px;
  padding:8px 22px 10px; box-shadow:0 7px 0 {P1}, 0 12px 26px rgba(0,0,0,.3); white-space:nowrap; }}
.chip.sm {{ font-size:34px; padding:7px 18px 9px; }}
.chip.hot {{ border-color:{CYAN}; box-shadow:0 7px 0 #0e9f96, 0 0 26px rgba(42,255,240,.45); }}
.chip .g {{ color:{OK}; }}
.big {{ font-weight:900; font-size:72px; color:#fff; -webkit-text-stroke:10px {INK}; paint-order:stroke fill; white-space:nowrap; }}
.brand {{ font-weight:900; font-size:84px; color:#fff; -webkit-text-stroke:9px {INK}; paint-order:stroke fill; letter-spacing:-2px; display:flex; align-items:center; gap:12px; }}
.brand b {{ color:{P2}; font-weight:900; }}
.hex {{ font-size:74px; color:{P2}; -webkit-text-stroke:0; text-shadow:0 0 24px rgba(168,85,247,.8); }}
.sub2 {{ font-weight:900; font-size:36px; color:#fff; background:rgba(10,10,15,.92); border-radius:999px; padding:8px 26px; }}
.sub2 span {{ color:{CYAN}; }}
.avail {{ font-weight:900; font-size:60px; color:#fff; background:linear-gradient(90deg,#15803d,{OK}); border:5px solid {INK}; border-radius:24px; padding:6px 30px 10px;
  box-shadow:0 8px 0 {INK}, 0 0 34px rgba(34,197,94,.6); }}
.btn {{ position:relative; overflow:hidden; font-weight:900; font-size:48px; color:#fff; background:linear-gradient(90deg,{P1},{P2}); border:5px solid {INK};
  border-radius:999px; padding:16px 40px; box-shadow:0 10px 0 {INK}, 0 0 40px rgba(168,85,247,.7); white-space:nowrap; }}
.shine {{ position:absolute; top:-20%; bottom:-20%; left:-50%; width:45%; background:linear-gradient(100deg,transparent,rgba(255,255,255,.35),transparent); }}
.arr {{ width:70px; height:40px; }}
.arr path {{ fill:none; stroke:{INK}; stroke-width:9; stroke-linecap:round; stroke-linejoin:round; }}
.sub {{ position:absolute; left:40px; right:40px; top:1420px; height:160px; display:flex; align-items:center; justify-content:center; opacity:0; }}
.sub p {{ font-weight:900; font-size:66px; line-height:1.12; color:#fff; text-align:center; white-space:nowrap; -webkit-text-stroke:11px #000; paint-order:stroke fill; }}
"""
open("index.html", "w").write(f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={W}, height={H}" />
    <title>LeadHive all trades ad overlay</title>
    <script src="assets/vendor/gsap.min.js"></script>
    <style>{css}</style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-width="{W}" data-height="{H}" data-duration="{T(TOTAL)}">
{stages}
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
def stampt(x):
    ms = int(round(x * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s_, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s_:02d},{ms:03d}"
open("captions.srt", "w").write("\n".join(f"{k + 1}\n{stampt(s)} --> {stampt(e)}\n{' '.join(w['text'] for w in c)}\n" for k, (s, e, c) in enumerate(SUB)))
open("transcript.txt", "w").write(" ".join(w["text"] for w in words) + "\n")
bad = [" ".join(w["text"] for w in c) for _, _, c in SUB if len(" ".join(w["text"] for w in c)) > 22]
for s, e, c in SUB: print(f"{s:6.2f}-{e:6.2f} [{len(' '.join(w['text'] for w in c)):2d}] {' '.join(w['text'] for w in c)}")
print("TOO LONG:", bad)
