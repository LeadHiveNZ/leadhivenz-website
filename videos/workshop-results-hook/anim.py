# ---- animations (JoeyMade card style), placed in the empty space above Joe's head ----
OFF = 91 / 30   # new hook clip (IMG_8009) in front
CUTS = [OFF + c for c in (13.33, 19.17, 28.63, 37.87, 64.63)]
def pop(sel, t, d=0.32, ease="back.out(2.2)", fr="{ opacity: 0, y: -30, scale: 0.8 }"):
    js.append(f'tl.fromTo("{sel}", {fr}, {{ opacity: 1, x: 0, y: 0, scale: 1, rotation: 0, duration: {d}, ease: "{ease}", immediateRender: false }}, {T(t)});')
def out(sel, t): js.append(f'tl.to("{sel}", {{ opacity: 0, y: -24, scale: 0.94, duration: 0.2, ease: "power2.in" }}, {T(t - 0.2)});')
def hide(*sels):
    for s in sels: js.append(f'tl.set("{s}", {{ opacity: 0 }}, 0);')
def chip_in(sel, t): pop(sel, t, d=0.28, ease="back.out(3)", fr="{ opacity: 0, y: 16, scale: 0.5 }")
def count(sel, t, v, d=0.7, prefix="$"):
    js.append(f'(() => {{ const o = {{ v: 0 }}, el = document.querySelector("{sel}"); tl.fromTo(o, {{ v: 0 }}, {{ v: {v}, duration: {d}, ease: "power2.out", immediateRender: false, onUpdate: () => {{ el.textContent = "{prefix}" + Math.round(o.v).toLocaleString("en-US"); }} }}, {T(t)}); }})();')

# HOOK: profit card over the new opening clip (Stripe chart visible on the laptop)
over.append('<div class="card hook" id="hk"><div class="kick">ONE ZOOM CALL</div><div class="hp" id="hkv">$0</div><div class="hl">PROFIT 💰</div></div>')
hide("#hk")
pop("#hk", 0.0, d=0.25, ease="back.out(2.5)", fr="{ opacity: 0, y: -20, scale: 0.85 }")
count("#hkv", 0.1, 4605, d=0.9)
js.append(f'tl.to("#hk", {{ scale: 1.06, duration: 0.16, yoyo: true, repeat: 3, ease: "sine.inOut" }}, {T(1.1)});')
out("#hk", OFF)
# A: live tonight + title (shot 1)
over.append('<div class="pill red" id="live">🔴 LIVE TONIGHT · 5PM · ZOOM</div>')
over.append('<div class="card" id="title"><div class="kick">FOR TRADIES</div><div class="big">CLAUDE AI<br>WORKSHOP</div></div>')
hide("#live", "#title")
pop("#live", OFF + 0.05, ease="back.out(3)"); out("#live", wt("Claude") - 0.02)
pop("#title", wt("Claude") - 0.05); out("#title", wt("Now"))
# B: numbers / wins / losses
over.append('<div class="row3" id="nwl"><span class="chip y" id="n1">📊 NUMBERS</span><span class="chip g" id="n2">✅ WINS</span><span class="chip r" id="n3">❌ LOSSES</span></div>')
hide("#n1", "#n2", "#n3")
chip_in("#n1", wt("numbers,") - 0.1); chip_in("#n2", wt("wins,") - 0.08); chip_in("#n3", wt("losses") - 0.08)
t_so = wt("So", wt("between.")); [out(s, t_so) for s in ("#n1", "#n2", "#n3")]
# C: October vs tonight
over.append('<div class="row3" id="ovt"><span class="chip w" id="o1">📅 OCTOBER</span><span class="vs" id="o2">VS</span><span class="chip red" id="o3">🔴 TONIGHT</span></div>')
hide("#o1", "#o2", "#o3")
chip_in("#o1", wt("October,") - 0.1); chip_in("#o2", wt("and", wt("October,")) - 0.05); chip_in("#o3", wt("tonight's") - 0.08)
[out(s, CUTS[0]) for s in ("#o1", "#o2", "#o3")]
# D: what I'm selling (shot 2)
over.append('<div class="card sell" id="sell"><div class="lh">WHAT I\'M SELLING</div><div class="chips"><span class="chip w" id="d1">⏱️ 1 HR 15 MIN</span><span class="chip y" id="d2">🎟️ $50 / TICKET</span></div></div>')
hide("#sell", "#d1", "#d2")
pop("#sell", wt("selling.") - 0.3); chip_in("#d1", wt("hour") - 0.1); chip_in("#d2", wt("$50") - 0.1)
out("#sell", CUTS[1])
# E: what every ticket gets (laptop shot) - compact, top strip only
items = [("Replay", "replay,"), ("Timestamps", "timestamps"), ("Sources", "sources"), ("Prompts", "prompts"), ("Downloads", "downloads")]
chips = "".join(f'<span class="tk" id="e{i}"><b>✓</b>{n}</span>' for i, (n, _) in enumerate(items))
over.append(f'<div class="card gets" id="gets"><div class="lh">🎁 EVERY TICKET GETS</div><div class="tks">{chips}</div></div>')
hide("#gets", *[f"#e{i}" for i in range(5)])
pop("#gets", CUTS[1] + 0.05)
for i, (_, k) in enumerate(items): chip_in(f"#e{i}", wt(k) - 0.1)
out("#gets", CUTS[2])
# F: offer ladder (shot 4)
over.append('''<div class="card ladder" id="lad"><div class="lh">THE OFFER LADDER</div>
  <div class="st" id="f1"><span class="no">1</span>🎟️ Workshop<span class="pr">$50</span></div>
  <div class="st" id="f2"><span class="no">2</span>🤝 1-on-1 setup<span class="pr">$350</span></div>
  <div class="st" id="f3"><span class="no">3</span>💻 Custom software<span class="pr">QUOTE</span></div></div>''')
hide("#lad", "#f1", "#f2", "#f3")
pop("#lad", CUTS[2] + 0.05)
def row_in(sel, t): js.append(f'tl.fromTo("{sel}", {{ opacity: 0, x: -50 }}, {{ opacity: 1, x: 0, duration: 0.28, ease: "power3.out", immediateRender: false }}, {T(t)});')
row_in("#f1", CUTS[2] + 0.25); row_in("#f2", wt("one-on-one") - 0.1); row_in("#f3", wt("software") - 0.1)
js.append(f'tl.fromTo("#f2 .pr", {{ scale: 1.6 }}, {{ scale: 1, duration: 0.3, ease: "back.out(3)", immediateRender: false }}, {T(wt("$350") - 0.05)});')
out("#lad", CUTS[3])
# G: results title + AUD note (shot 5)
over.append('<div class="card res" id="rt"><div class="kick">THE NUMBERS</div><div class="big2">WORKSHOP 1<br>RESULTS</div><div class="chips"><span class="chip w" id="aud">💱 ALL IN AUD</span><span class="chip y" id="fx">NZD × 0.80</span></div></div>')
hide("#rt", "#aud", "#fx")
pop("#rt", CUTS[3] + 0.05); chip_in("#aud", wt("Australian") - 0.1); chip_in("#fx", wt("80") - 0.1)
t_so2 = wt("So", wt("dollar.")); out("#rt", t_so2)
# H: revenue board
rows = [("r1", "🎟️ 50 tickets", "50", "2,098", 2098), ("r2", "🤝 7 one-on-ones", "7", "$2,115.", 2115), ("r3", "💻 1 custom build", "One", "$2,000.", 2000)]
rh = "".join(f'<div class="br" id="{r}"><span>{esc(lab)}</span><b id="{r}v">$0</b></div>' for r, lab, *_ in rows)
over.append(f'<div class="card board" id="bd"><div class="lh">WORKSHOP 1 · AUD</div>{rh}<div class="tot" id="tot"><span>TOTAL</span><b id="totv">$0</b></div></div>')
hide("#bd", "#tot", *[f"#{r}" for r, *_ in rows])
pop("#bd", t_so2 + 0.02)
for r, lab, k1, k2, v in rows:
    t1 = wt(k1, t_so2 - 0.1); row_in(f"#{r}", t1 - 0.08); count(f"#{r}v", wt(k2, t1) - 0.15, v, d=0.6)
t_tot = wt("$6,213"); pop("#tot", t_tot - 0.25, fr="{ opacity: 0, y: 14, scale: 0.9 }"); count("#totv", t_tot - 0.1, 6213, d=0.7)
t_min = wt("Minus"); out("#bd", t_min)
# I: profit card
over.append('''<div class="card pl" id="pl"><div class="pr2"><span>Revenue</span><b>$6,213</b></div>
  <div class="pr2 neg" id="cost"><span>− Ads, software, Stripe</span><b>$1,608</b></div>
  <div class="profit" id="prof"><span>PROFIT</span><b id="profv">$0</b></div><div class="stamp" id="one">FROM ONE WORKSHOP</div></div>''')
hide("#pl", "#cost", "#prof", "#one")
pop("#pl", t_min - 0.05); pop("#cost", wt("$1,608.") - 0.15, fr="{ opacity: 0, y: 14, scale: 0.9 }")
t_p = wt("$4,605"); pop("#prof", t_p - 0.3, d=0.35, ease="back.out(2)", fr="{ opacity: 0, y: 20, scale: 0.7 }"); count("#profv", t_p - 0.2, 4605, d=0.9)
js.append(f'tl.to("#prof", {{ scale: 1.06, duration: 0.18, yoyo: true, repeat: 3, ease: "sine.inOut" }}, {T(t_p + 0.8)});')
pop("#one", wt("one", t_p) - 0.05, d=0.3, ease="back.out(2.5)", fr="{ opacity: 0, y: 0, scale: 2.2, rotation: -12 }")
js.append('tl.set("#one", { rotation: -4 }, 0);')
out("#pl", CUTS[4])
# J: follow for part 2 (shot 6)
over.append('<div class="card end" id="end"><div class="kick">PART 2</div><div class="eb">TONIGHT\'S<br>NUMBERS</div><div class="chip y" id="fol">👉 FOLLOW</div></div>')
hide("#end", "#fol")
pop("#end", CUTS[4] + 0.05); chip_in("#fol", wt("follow") - 0.1)
js.append(f'tl.to("#fol", {{ scale: 1.1, duration: 0.18, yoyo: true, repeat: 3, ease: "sine.inOut" }}, {T(wt("follow") + 0.3)});')
