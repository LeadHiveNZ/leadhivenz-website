# ---- Part 3 animations (JoeyMade card style), kept in the sky above Joe's head (y < ~500) ----
CUTS = [15.73, 38.70, 50.53, 55.47, 64.57, 75.77, 83.57]
def pop(sel, t, d=0.32, ease="back.out(2.2)", fr="{ opacity: 0, y: -30, scale: 0.8 }"):
    js.append(f'tl.fromTo("{sel}", {fr}, {{ opacity: 1, x: 0, y: 0, scale: 1, rotation: 0, duration: {d}, ease: "{ease}", immediateRender: false }}, {T(t)});')
def out(sel, t): js.append(f'tl.to("{sel}", {{ opacity: 0, y: -24, scale: 0.94, duration: 0.2, ease: "power2.in" }}, {T(t - 0.2)});')
def hide(*sels):
    for s in sels: js.append(f'tl.set("{s}", {{ opacity: 0 }}, 0);')
def chip_in(sel, t): pop(sel, t, d=0.28, ease="back.out(3)", fr="{ opacity: 0, y: 16, scale: 0.5 }")
def row_in(sel, t): js.append(f'tl.fromTo("{sel}", {{ opacity: 0, x: -50 }}, {{ opacity: 1, x: 0, duration: 0.28, ease: "power3.out", immediateRender: false }}, {T(t)});')
def count(sel, t, v, d=0.7, prefix="$"):
    js.append(f'(() => {{ const o = {{ v: 0 }}, el = document.querySelector("{sel}"); tl.fromTo(o, {{ v: 0 }}, {{ v: {v}, duration: {d}, ease: "power2.out", immediateRender: false, onUpdate: () => {{ el.textContent = "{prefix}" + Math.round(o.v).toLocaleString("en-US"); }} }}, {T(t)}); }})();')
def pulse(sel, t, n=3, s=1.07): js.append(f'tl.to("{sel}", {{ scale: {s}, duration: 0.16, yoyo: true, repeat: {n}, ease: "sine.inOut" }}, {T(t)});')

# 1) title + "watch part 1"
over.append('<div class="card" id="title"><div class="kick">PART 2</div><div class="big2">HOW I CREATED MY<br>MARKETING AGENCY</div></div>')
over.append('<div class="pill" id="p1">👈 WATCH PART 1 FIRST</div>')
hide("#title", "#p1")
pop("#title", 0.02); out("#title", wt("If"))
pop("#p1", wt("If") - 0.02, ease="back.out(3)"); out("#p1", wt("So"))
# 2) what I had at this stage
HAD = [("x", "No website", "website"), ("t", "A domain", "domain"), ("t", "Some ads", "ads"), ("t", "A plumbing page", "plumbing"), ("x", "No previous results", "previous"), ("s", "Just my spreadsheet", "spreadsheet")]
rows = "".join(f'<div class="hr" id="h{i}"><span class="ic {k}">{"✕" if k == "x" else "✓" if k == "t" else "📊"}</span>{esc(txt)}</div>' for i, (k, txt, _) in enumerate(HAD))
over.append(f'<div class="card had" id="had"><div class="lh">AT THIS STAGE</div><div class="hg">{rows}</div></div>')
hide("#had", *[f"#h{i}" for i in range(len(HAD))])
t_so = wt("So"); pop("#had", wt("stage,") - 0.25)
for i, (_, _, k) in enumerate(HAD): row_in(f"#h{i}", wt(k, t_so) - 0.12)
t_so2 = wt("So", wt("created.", 12.0)); out("#had", t_so2)
# 3) plumbers keen but no evidence
over.append('<div class="row3" id="ke"><span class="chip g" id="k1">👍 KEEN ON LEADS</span><span class="chip w" id="k2">🤷 NO EVIDENCE</span></div>')
hide("#k1", "#k2")
chip_in("#k1", wt("keen") - 0.1); chip_in("#k2", wt("evidence.") - 0.15)
out("#k1", CUTS[0]); out("#k2", CUTS[0])
# 4) price card -> $5,000
over.append('''<div class="card price" id="pr"><div class="lh">MY PRICE</div>
  <div class="pq" id="q1"><span>Setup fee</span><b>$500</b></div>
  <div class="pq" id="q2"><span>Per month</span><b>$1,500</b></div>
  <div class="pq" id="q3"><span>Minimum term</span><b>3 MONTHS</b></div>
  <div class="ptot" id="q4"><span>TOTAL</span><b id="q4v">$0</b></div></div>''')
hide("#pr", "#q1", "#q2", "#q3", "#q4")
pop("#pr", wt("price") - 0.2)
row_in("#q1", wt("$500") - 0.1); row_in("#q2", wt("$1,500") - 0.1); row_in("#q3", wt("minimum") - 0.1)
pop("#q4", wt("5") - 0.15, fr="{ opacity: 0, y: 14, scale: 0.9 }"); count("#q4v", wt("5") - 0.05, 5000, d=0.6)
t_which = wt("Which"); out("#pr", t_which)
over.append('<div class="pill" id="exp">💸 ONE OF THE PRICIER ONES</div>')
hide("#exp"); pop("#exp", wt("expensive") - 0.1, ease="back.out(3)"); out("#exp", wt("But", t_which))
# 5) my proof
over.append('''<div class="card proof" id="pf"><div class="lh">WHAT I HAD TO SHOW</div><div class="chips">
  <span class="chip y" id="m1">📞 12–13 LEADS</span><span class="chip g" id="m2">💰 $6K+ OF WORK</span></div>
  <div class="chips sp"><span class="chip w" id="m3">📅 90 DAYS → MAKES SENSE ✅</span></div></div>''')
hide("#pf", "#m1", "#m2", "#m3")
t_but = wt("But", t_which); pop("#pf", t_but + 0.05)
chip_in("#m1", wt("12") - 0.1); chip_in("#m2", wt("six", t_but) - 0.1); chip_in("#m3", wt("90-day") - 0.1)
out("#pf", wt("anyway,"))
# 6) the trial plumber
over.append('''<div class="card trial" id="tr"><div class="lh">THE FIRST PLUMBER</div>
  <div class="tq" id="t1">🔧 Just started his business</div>
  <div class="tq" id="t2">⏳ "I'll get back to you in a week"</div>
  <div class="tq hot" id="t3">🎁 Every new lead → sent to him free</div></div>''')
hide("#tr", "#t1", "#t2", "#t3")
pop("#tr", wt("plumber") - 0.2)
row_in("#t1", wt("started") - 0.1); row_in("#t2", wt("back", wt("started")) - 0.15); row_in("#t3", wt("every") - 0.1)
out("#tr", CUTS[1])
# 7) 4-5 days later: last one, then pay
over.append('<div class="pill" id="d45">⏱️ 4–5 DAYS LATER</div>')
over.append('<div class="bub" id="bu1">"This is your last one."</div><div class="bub b2" id="bu2">"Then you have to pay me." 💳</div>')
hide("#d45", "#bu1", "#bu2")
pop("#d45", wt("four") - 0.15, ease="back.out(3)"); out("#d45", wt("Look,"))
pop("#bu1", wt("Look,") - 0.05, fr="{ opacity: 0, y: 20, scale: 0.6 }")
pop("#bu2", wt("pay") - 0.2, fr="{ opacity: 0, y: 20, scale: 0.6 }")
t_morn = wt("morning,")
out("#bu1", t_morn - 0.1); out("#bu2", t_morn - 0.1)
# 8) bank notification +$2,000 -> first client
over.append('''<div class="notif" id="nt"><div class="nh"><span class="na">🏦</span><b>BANK</b><span class="nw">now</span></div>
  <div class="nb">Payment received</div><div class="nv" id="ntv">+$0.00</div></div>''')
over.append('<div class="row3 lo" id="sp"><span class="chip w" id="z1">$500 SETUP</span><span class="plus" id="z2">+</span><span class="chip y" id="z3">$1,500 MONTH 1</span></div>')
over.append('<div class="stampbig" id="fc">🎉 FIRST CLIENT!</div>')
hide("#nt", "#z1", "#z2", "#z3", "#fc")
t_ex = wt("extra")
js.append(f'tl.fromTo("#nt", {{ opacity: 0, y: -260 }}, {{ opacity: 1, y: 0, duration: 0.45, ease: "back.out(1.6)", immediateRender: false }}, {T(t_ex - 0.1)});')
js.append(f'(() => {{ const o = {{ v: 0 }}, el = document.querySelector("#ntv"); tl.fromTo(o, {{ v: 0 }}, {{ v: 2000, duration: 0.6, ease: "power2.out", immediateRender: false, onUpdate: () => {{ el.textContent = "+$" + Math.round(o.v).toLocaleString("en-US") + ".00"; }} }}, {T(wt("$2,000") - 0.05)}); }})();')
t_s = wt("$500", t_ex); chip_in("#z1", t_s - 0.1); chip_in("#z2", wt("plus", t_s) - 0.05); chip_in("#z3", wt("$1,500", t_s) - 0.1)
t_fc = wt("first", wt("installment.")); out("#z1", t_fc); out("#z2", t_fc); out("#z3", t_fc)
pop("#fc", t_fc - 0.05, d=0.35, ease="back.out(2.5)", fr="{ opacity: 0, y: 0, scale: 2.2, rotation: -12 }")
js.append('tl.set("#fc", { rotation: -5 }, 0);')
out("#nt", CUTS[2]); out("#fc", CUTS[2])
# 9) moved to Australia, jobs I hated
over.append('<div class="row3" id="au"><span class="chip w" id="a1">✈️ MOVED TO AUSTRALIA</span></div><div class="row3 lo2" id="au2"><span class="chip r" id="a2">😩 JOBS I HATED</span></div>')
hide("#a1", "#a2")
chip_in("#a1", wt("Australia") - 0.15); chip_in("#a2", wt("hated.") - 0.2)
out("#a1", CUTS[3]); out("#a2", CUTS[3])
# 10) door-knocking clip: label + stats board
over.append('<div class="pill tag" id="tag">📼 THE JOB I HATED</div>')
over.append('''<div class="card stats" id="stt"><div class="lh">TODAY'S STATS</div>
  <div class="pq" id="x1"><span>🚪 Doors, no answer</span><b>~50</b></div>
  <div class="pq" id="x2"><span>🗣️ People talked to</span><b>30</b></div>
  <div class="pq" id="x3"><span>✅ Said yes</span><b>2</b></div></div>''')
hide("#tag", "#stt", "#x1", "#x2", "#x3")
pop("#tag", CUTS[3] + 0.05, ease="back.out(3)")
out("#tag", wt("stats.") + 0.3)
pop("#stt", wt("stats.") + 0.15)
row_in("#x1", wt("fifty") - 0.1); row_in("#x2", wt("thirty") - 0.1); row_in("#x3", wt("two", wt("thirty")) - 0.1)
t_this = wt("This", wt("now.")); out("#stt", t_this - 0.3)
# swear stickers on the beeps
over.append('<div class="sw" id="w1">🤬</div><div class="sw w2" id="w2">🤬</div>')
hide("#w1", "#w2")
for sid, after in (("#w1", 70.0), ("#w2", 72.0)):
    t_f = wt("f***ing", after)
    pop(sid, t_f - 0.1, d=0.25, ease="back.out(3)", fr="{ opacity: 0, y: 0, scale: 0.2, rotation: -25 }"); out(sid, t_f + 0.75)
# 11) cold calling on lunch break
over.append('''<div class="card calls" id="cc"><div class="lh">📞 COLD CALLING PLUMBERS</div><div class="chips">
  <span class="chip w" id="r1">Wellington</span><span class="chip w" id="r2">Auckland</span><span class="chip w" id="r3">Hawke's Bay</span></div>
  <div class="chips sp"><span class="chip y" id="l1">🥪 LUNCH BREAK</span><span class="chip y" id="l2">🌙 AFTER WORK</span></div></div>''')
hide("#cc", "#r1", "#r2", "#r3", "#l1", "#l2")
pop("#cc", wt("plumbers", CUTS[5]) - 0.2)
chip_in("#r1", wt("Wellington,") - 0.1); chip_in("#r2", wt("Auckland,") - 0.1); chip_in("#r3", wt("Hawke's") - 0.1)
chip_in("#l1", wt("lunch") - 0.1); chip_in("#l2", wt("after", wt("lunch")) - 0.1)
out("#cc", CUTS[6])
# 12) end card
over.append('<div class="card end" id="end"><div class="kick">STAY TUNED</div><div class="eb">PART 3<br>COMING</div><div class="chip y" id="fol">👉 FOLLOW</div></div>')
hide("#end", "#fol")
pop("#end", CUTS[6] + 0.05); chip_in("#fol", wt("three.", CUTS[6]) - 0.1); pulse("#fol", wt("three.", CUTS[6]) + 0.3)
