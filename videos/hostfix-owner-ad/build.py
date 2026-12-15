#!/usr/bin/env python3
"""HostFix owner ad: cut of IMG_7816 + IMG_7817 with captions and HostFix-brand animated cards
(location, now live, ringing around, 90+ fixed-price jobs, 24-hour tap, MoJ checked, sign-up end card)."""
import json, html, difflib, re
W, H, FPS = 1080, 1920, 30
TOTAL = sum(b - a for _, a, b in json.load(open("edl.json"))["EDL"]) / 30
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
def pop(sel, t, d=0.32, ease="back.out(2.2)", fr="{ opacity: 0, y: -30, scale: 0.8 }"):
    js.append(f'tl.fromTo("{sel}", {fr}, {{ opacity: 1, x: 0, y: 0, scale: 1, rotation: 0, duration: {d}, ease: "{ease}", immediateRender: false }}, {T(t)});')
def out(sel, t): js.append(f'tl.to("{sel}", {{ opacity: 0, y: -24, scale: 0.94, duration: 0.2, ease: "power2.in" }}, {T(t - 0.2)});')
def hide(*sels):
    for s in sels: js.append(f'tl.set("{s}", {{ opacity: 0 }}, 0);')
LOGO = '<span class="logo"><span class="lg"><i></i></span>HostFix</span>'

# 1) hook: location pill -> HostFix NOW LIVE
over.append('<div class="pill gold" id="loc">📍 QUEENSTOWN + WĀNAKA</div>')
over.append('<div class="pill dark" id="who">🏡 OWNERS + PROPERTY MANAGERS</div>')
over.append(f'<div class="card" id="live">{LOGO}<div class="nl"><span class="dot" id="dot"></span>NOW LIVE</div><div class="sm">For owners + property managers</div></div>')
hide("#loc", "#who", "#live")
pop("#loc", wt("Queenstown") - 0.05, ease="back.out(3)")
pop("#who", wt("property") - 0.1, ease="back.out(3)", fr="{ opacity: 0, y: 20, scale: 0.6 }")
t_hf = wt("HostFix"); out("#loc", t_hf); out("#who", t_hf)
pop("#live", t_hf - 0.02)
js.append(f'tl.fromTo("#dot", {{ scale: 1 }}, {{ scale: 1.5, duration: 0.25, yoyo: true, repeat: 3, ease: "sine.inOut" }}, {T(wt("live"))});')
t_ev = wt("Everyone"); out("#live", t_ev)

# 2) pain: ringing around 8-9 plumbers
tiles = "".join(f'<span class="tile" id="p{i}">📞<b id="x{i}">✕</b></span>' for i in range(9))
over.append(f'<div class="card calls" id="calls"><div class="kick">RINGING AROUND</div><div class="tiles">{tiles}</div><div class="cl" id="cl">8–9 plumbers you don\'t know</div></div>')
over.append('<div class="stk s1" id="tc">⏳ TIME-CONSUMING</div><div class="stk s2" id="ur">❌ UNRELIABLE</div>')
hide("#calls", "#cl", "#tc", "#ur", *[f"#p{i}" for i in range(9)], *[f"#x{i}" for i in range(9)])
t_ring = wt("ringing"); pop("#calls", t_ring - 0.1)
t_8 = wt("eight")
for i in range(9):
    pop(f"#p{i}", t_8 - 0.1 + i * 0.07, d=0.25, ease="back.out(3)", fr="{ opacity: 0, y: 20, scale: 0.3 }")
pop("#cl", wt("plumbers") - 0.1, fr="{ opacity: 0, y: 14, scale: 0.9 }")
t_tc = wt("time-consuming"); pop("#tc", t_tc - 0.05, ease="back.out(3)", fr="{ opacity: 0, y: 0, scale: 0.3, rotation: -20 }")
t_ur = wt("unreliable."); pop("#ur", t_ur - 0.1, ease="back.out(3)", fr="{ opacity: 0, y: 0, scale: 0.3, rotation: 20 }")
for i in range(9):
    pop(f"#x{i}", t_ur - 0.05 + i * 0.04, d=0.2, ease="back.out(3)", fr="{ opacity: 0, y: 0, scale: 2 }")
t_we = wt("We", t_ur); out("#calls", t_we); out("#tc", t_we); out("#ur", t_we)
js.append('tl.set("#tc", { rotation: -6 }, 0); tl.set("#ur", { rotation: 5 }, 0);')

# 3) solution: 90+ fixed-price jobs, booked in 15 min (phone s2 on the right)
def phone(pid, img):
    over.append(f'<div class="ph" id="{pid}"><img src="assets/shots/{img}" alt="" /></div>')
    hide(f"#{pid}")
def ph_in(pid, t): js.append(f'tl.fromTo("#{pid}", {{ opacity: 0, x: 420, rotation: 8 }}, {{ opacity: 1, x: 0, rotation: 2, duration: 0.45, ease: "power3.out", immediateRender: false }}, {T(t)});')
def ph_out(pid, t): js.append(f'tl.to("#{pid}", {{ opacity: 0, x: 420, duration: 0.3, ease: "power2.in" }}, {T(t - 0.3)});')
phone("ph2", "s2.png")
over.append('<div class="card lc" id="jobs"><div class="n90"><span id="cnt">90</span>+</div><div class="lt">FIXED-PRICE<br>JOBS</div><div class="chip" id="b15">⚡ Booked in 15 min</div></div>')
hide("#jobs", "#b15")
t_90 = wt("90"); ph_in("ph2", wt("We", t_ur) + 0.05); pop("#jobs", t_90 - 0.25, fr="{ opacity: 0, x: -60, y: 0, scale: 0.9 }")
js.append(f'tl.fromTo("#cnt", {{ innerText: 0 }}, {{ innerText: 90, snap: {{ innerText: 1 }}, duration: 0.6, ease: "power2.out", immediateRender: false }}, {T(t_90 - 0.2)});')
pop("#b15", wt("15") - 0.1, ease="back.out(3)", fr="{ opacity: 0, y: 20, scale: 0.5 }")
t_you = wt("You", wt("15")); out("#jobs", t_you); ph_out("ph2", t_you)

# 4) 24 hours at a click (phone s5, tap the button)
phone("ph5", "s5.png")
over.append('<div class="tap" id="tap"></div>')
over.append('<div class="card lc" id="h24"><div class="kick">ONE TAP</div><div class="n24">24<span>HRS</span></div><div class="lt sm2">Tradie on site</div></div>')
hide("#h24", "#tap")
t_one = wt("one"); ph_in("ph5", t_one - 0.3)
pop("#h24", wt("24") - 0.15, fr="{ opacity: 0, x: -60, y: 0, scale: 0.9 }")
t_click = wt("click")
js.append(f'tl.fromTo("#tap", {{ opacity: 0.9, scale: 0.2 }}, {{ opacity: 0, scale: 2.4, duration: 0.55, ease: "power2.out", immediateRender: false }}, {T(t_click)});')
js.append(f'tl.fromTo("#tap", {{ opacity: 0.9, scale: 0.2 }}, {{ opacity: 0, scale: 2.4, duration: 0.55, ease: "power2.out", immediateRender: false }}, {T(t_click + 0.35)});')
js.append(f'tl.to("#ph5", {{ scale: 1.04, duration: 0.12, yoyo: true, repeat: 1 }}, {T(t_click)});')
t_wr = wt("We're"); out("#h24", t_wr); ph_out("ph5", t_wr)

# 5) trust + urgency
over.append('<div class="card" id="moj"><div class="kick">EVERY TRADIE</div><div class="mt">🛡️ Ministry of Justice<br>checked</div><div class="stamp" id="stamp">✓ CHECKED</div></div>')
over.append('<div class="pill gold" id="first">🚀 FIRST JOBS MOMENTS AWAY</div>')
hide("#moj", "#stamp", "#first")
pop("#moj", wt("Ministry") - 0.3)
pop("#stamp", wt("checked,") - 0.05, d=0.3, ease="back.out(2.5)", fr="{ opacity: 0, y: 0, scale: 2.4, rotation: -14 }")
js.append('tl.set("#stamp", { rotation: -8 }, 0);')
t_first = wt("first"); out("#moj", t_first - 0.05)
pop("#first", t_first, ease="back.out(3)")
js.append(f'tl.to("#first", {{ scale: 1.07, duration: 0.18, yoyo: true, repeat: 3, ease: "sine.inOut" }}, {T(wt("moments") + 0.1)});')
t_end = wt("We", wt("away.")); out("#first", t_end)

# 6) end card
over.append(f'<div class="card end" id="end">{LOGO}<div class="eb">SIGN UP NOW</div>'
            '<div class="chips"><span class="chip">📍 Queenstown</span><span class="chip">📍 Wānaka</span></div>'
            '<div class="cta" id="cta">LINK BELOW <span id="arr">⬇</span></div></div>')
hide("#end")
pop("#end", t_end - 0.05)
js.append(f'tl.to("#arr", {{ y: 12, duration: 0.25, yoyo: true, repeat: 5, ease: "sine.inOut" }}, {T(t_end + 0.4)});')

for gi, (s, e, c) in enumerate(SUB):
    over.append(f'<div class="sub" id="s{gi}"><p>{esc(" ".join(w["text"] for w in c))}</p></div>')
    js.append(f'tl.set("#s{gi}", {{ opacity: 0 }}, 0); tl.set("#s{gi}", {{ opacity: 1 }}, {T(s)}); tl.set("#s{gi}", {{ opacity: 0 }}, {T(e)});')
js.append(f'tl.set({{}}, {{}}, {T(TOTAL)});')
css = f"""
* {{ margin:0; padding:0; box-sizing:border-box; }}
html, body {{ width:{W}px; height:{H}px; overflow:hidden; background:transparent; }}
#root {{ position:relative; width:100%; height:100%; overflow:hidden; background:transparent; font-family:'Montserrat', sans-serif; }}
.pill {{ position:absolute; top:130px; left:0; right:0; margin:auto; width:max-content; font-weight:900; font-size:50px; letter-spacing:1px;
  border-radius:999px; padding:16px 40px; box-shadow:0 14px 40px rgba(0,0,0,0.45); }}
.pill.dark {{ top:250px; font-size:38px; background:{NAVY}; color:{CREAM}; border:3px solid {GOLD}; }}
.pill.gold {{ background:{GOLD}; color:{NAVY}; }}
.card {{ position:absolute; top:70px; left:0; right:0; margin:auto; width:860px; background:{NAVY}; color:{CREAM}; border-radius:36px;
  box-shadow:0 20px 60px rgba(0,0,0,0.5); padding:26px 34px; text-align:center; border:3px solid rgba(255,255,255,0.10); }}
.logo {{ display:inline-flex; align-items:center; gap:14px; font-weight:900; font-size:62px; letter-spacing:-1px; color:{CREAM}; }}
.lg {{ position:relative; width:46px; height:58px; border-radius:8px; background:{GOLD}; }}
.lg i {{ position:absolute; left:8px; top:8px; width:18px; height:42px; border-radius:3px; background:{NAVY}; }}
.nl {{ display:flex; align-items:center; justify-content:center; gap:18px; font-weight:900; font-size:96px; line-height:1; color:{GOLD}; margin:10px 0 6px; }}
.dot {{ width:34px; height:34px; border-radius:50%; background:{GREEN}; box-shadow:0 0 0 8px rgba(47,179,107,0.3); }}
.sm {{ font-weight:700; font-size:36px; opacity:0.85; }}
.kick {{ display:inline-block; font-weight:900; font-size:30px; letter-spacing:3px; color:{NAVY}; background:{GOLD}; border-radius:999px; padding:6px 22px; }}
.calls {{ width:960px; padding:22px 26px; }}
.tiles {{ display:flex; justify-content:center; gap:10px; margin:18px 0 12px; }}
.tile {{ position:relative; width:90px; height:90px; border-radius:20px; background:{NAVY2}; font-size:50px; display:flex; align-items:center; justify-content:center; border:3px solid rgba(255,255,255,0.12); }}
.tile b {{ position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-size:72px; font-weight:900; color:{RED}; text-shadow:0 0 6px #000; }}
.cl {{ font-weight:800; font-size:40px; }}
.stk {{ position:absolute; top:350px; font-weight:900; font-size:42px; padding:12px 26px; border-radius:18px; color:#fff; box-shadow:0 12px 30px rgba(0,0,0,0.5); }}
.stk.s1 {{ left:40px; background:{NAVY2}; border:3px solid {GOLD}; }}
.stk.s2 {{ right:40px; background:{RED}; }}
.ph {{ position:absolute; top:40px; left:752px; width:300px; border-radius:30px; overflow:hidden; box-shadow:0 24px 60px rgba(0,0,0,0.6); border:4px solid {INK}; }}
.ph img {{ display:block; width:100%; }}
.tap {{ position:absolute; left:902px; top:380px; width:120px; height:120px; margin:-60px 0 0 -60px; border-radius:50%; border:8px solid {GOLD}; background:rgba(215,236,76,0.35); }}
.lc {{ left:36px; right:auto; margin:0; width:680px; top:80px; padding:28px 30px; }}
.n90 {{ font-weight:900; font-size:170px; line-height:0.9; color:{GOLD}; letter-spacing:-4px; }}
.lt {{ font-weight:900; font-size:56px; line-height:1; margin:6px 0 16px; }}
.lt.sm2 {{ font-size:44px; margin:4px 0 0; }}
.chip {{ display:inline-block; font-weight:900; font-size:38px; color:{NAVY}; background:{CREAM}; border-radius:16px; padding:8px 22px; }}
.n24 {{ font-weight:900; font-size:190px; line-height:0.95; color:{GOLD}; letter-spacing:-6px; margin-top:8px; }}
.n24 span {{ font-size:64px; letter-spacing:0; margin-left:10px; color:{CREAM}; }}
.mt {{ font-weight:900; font-size:64px; line-height:1.05; margin:16px 0 8px; }}
.stamp {{ display:inline-block; margin-top:8px; font-weight:900; font-size:52px; color:#fff; background:{GREEN}; border:5px solid #fff; border-radius:16px; padding:6px 26px; }}
.end {{ width:900px; padding:30px 34px; }}
.eb {{ font-weight:900; font-size:104px; line-height:1; color:{GOLD}; margin:12px 0 18px; }}
.chips {{ display:flex; justify-content:center; gap:16px; }}
.cta {{ margin-top:18px; font-weight:900; font-size:44px; letter-spacing:2px; }}
.cta span {{ display:inline-block; color:{GOLD}; }}
.sub {{ position:absolute; left:40px; right:40px; top:1300px; height:160px; display:flex; align-items:center; justify-content:center; opacity:0; }}
.sub p {{ font-weight:900; font-size:66px; line-height:1.12; color:#fff; text-align:center; white-space:nowrap; -webkit-text-stroke:11px #000; paint-order:stroke fill; }}
"""
open("index.html", "w").write(f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={W}, height={H}" />
    <title>HostFix owner ad</title>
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
