#!/usr/bin/env python3
"""The Tipsy Tui caravan ad: animation layer only (titles, story beats, fit-out checklist, crew card, event list,
end card), rendered with transparency and composited onto the re-cut HDR footage (cutmap.json). Times are output seconds."""
import json, html
cut = json.load(open("cutmap.json")); F = 30
W, H = 1080, 1920
CUT_END = cut["total_frames"] / F
END = round(33.2 - CUT_END, 3)  # end card runs to the end of the voiceover (Rockley Rd 6: 33.2s)
TOTAL = round(CUT_END + END, 3)
GREEN, TEAL, AMBER, CREAM = "#173a2e", "#1a8f8a", "#f5b83d", "#fff7e6"
S = {s["name"]: (s["out_frame"] / F, (s["out_frame"] + s["frames"]) / F) for s in cut["shots"]}
def T(x): return f"{x:.3f}"
over, js = [], []
def fin(sel, a, dy=18, d=0.45):
    js.append(f'tl.set("{sel}", {{ opacity: 0, y: {dy} }}, 0);')
    js.append(f'tl.to("{sel}", {{ opacity: 1, y: 0, duration: {d}, ease: "power2.out" }}, {T(a)});')
def fout(sel, b, d=0.3):
    js.append(f'tl.to("{sel}", {{ opacity: 0, duration: {d}, ease: "power1.in" }}, {T(b - d)});')
    js.append(f'tl.set("{sel}", {{ visibility: "hidden" }}, {T(b)});')
def box(bid, inner, a, b, cls=""):
    over.append(f'<div class="hl {cls}" id="{bid}"><div class="hbox">{inner}</div></div>'); fin(f"#{bid}", a)
    if b: fout(f"#{bid}", b)

# All timings below follow the voiceover (Rockley Rd 6.m4a, laid from 0.0s untouched): word times from its transcript.
over.append('<div class="title" id="ttl"><div class="big">THE TIPSY TUI</div><div class="pill">Christchurch\'s mobile caravan bar</div></div>')
fin("#ttl", 0.12, 24, 0.5); fout("#ttl", 3.65)                                # "This is the Tipsy Tui, Christchurch's mobile caravan bar"
box("hk", 'Bringing the pub <em>to you</em> 🍻', 3.75, 5.45)                   # "We bring the pub to you" 4.16
box("st1", 'It didn\'t start like <em>this…</em>', 5.55, 7.05)                # 5.6
box("st0", 'A <em>1969</em> caravan 🚐', 7.15, 9.25)                            # "We bought a 1969 caravan" 7.2
box("st2", 'Stripped back &amp; <em>re-framed</em>', 9.3, 11.12)               # "stripped it right back, reframed it" 9.36
box("st3", 'Re-clad &amp; <em>re-painted</em>', 11.17, 12.92)                  # "recladded it and painted it" 11.2
box("st4", '<em>Built from scratch</em> 🔨', 12.97, 14.22)                      # 13.04
items = [("Timber bar top", 15.55), ("Beer on tap", 16.65), ("Chilled fridges", 17.45), ("…and the lot!", 18.2)]
over.append('<div class="fit" id="fit"><div class="fhead">THE FIT-OUT</div>' + "".join(f'<div class="fi" id="fi{k}"><b>✓</b> {t}</div>' for k, (t, _) in enumerate(items)) + '</div>')
fin("#fit", 14.3, 14, 0.3)                                                     # "Then we fit it out" 14.32
for k, (_, t0) in enumerate(items): fin(f"#fi{k}", t0, 10, 0.25)
fout("#fit", 18.65)                                                            # neon switches on at 18.67
box("op1", 'Tap beer · wine · <em>cocktails</em>', 20.25, 22.3)               # 20.25
over.append('<div class="hl crew" id="crew"><div class="hbox">We\'re <em>Kieran &amp; Joe</em> 👋</div><div class="sub">The crew behind The Tipsy Tui</div></div>')
fin("#crew", 22.4, 14, 0.35); fout("#crew", 23.9)                              # "We're Kieran and Joe" 22.57
ev = [("💍 Weddings", 24.75), ("🏢 Corporate events", 25.4), ("🍻 Stag &amp; hen dos", 26.35), ("🎉 Birthdays &amp; parties", 27.55)]
over.append('<div class="ev" id="ev"><div class="ehead">BOOK US FOR</div>' + "".join(f'<div class="ei" id="ei{k}">{t}</div>' for k, (t, _) in enumerate(ev)) + '</div>')
fin("#ev", 23.98, 14, 0.3)                                                     # "taking bookings for" 24.0
for k, (_, t0) in enumerate(ev): fin(f"#ei{k}", t0, 12, 0.28)
fout("#ev", CUT_END + 0.3)
# 5 end card
over.append(f'''<div class="endc" id="endc">
  <img class="logo" id="elogo" src="assets/logo.png" alt="" />
  <div class="etitle" id="et1">BRING THE PUB TO<br/>YOUR NEXT EVENT</div>
  <div class="eline" id="et2">Weddings · Corporate · Stag dos · Parties</div>
  <div class="ebtn" id="et3">Book now 👇</div>
  <div class="esmall" id="et4">Canterbury &amp; the South Island · @thetipsytui</div>
</div>''')
js.append('tl.set("#endc", { opacity: 0 }, 0);')
js.append(f'tl.to("#endc", {{ opacity: 1, duration: 0.45, ease: "power1.out" }}, {T(CUT_END - 0.1)});')
fin("#elogo", CUT_END + 0.15, 20, 0.5)
for k, sel in enumerate(["#et1", "#et2", "#et3", "#et4"]): fin(sel, CUT_END + 0.45 + k * 0.25, 14, 0.4)
js.append(f'tl.set({{}}, {{}}, {T(TOTAL)});')

css = f"""
* {{ margin:0; padding:0; box-sizing:border-box; }}
html, body {{ width:{W}px; height:{H}px; overflow:hidden; background:transparent; }}
#root {{ position:relative; width:100%; height:100%; overflow:hidden; background:transparent; }}
.title {{ position:absolute; left:0; right:0; top:250px; display:flex; flex-direction:column; align-items:center; gap:18px; opacity:0; }}
.title .big {{ font-family:'Bebas Neue', sans-serif; font-size:176px; line-height:0.9; color:{CREAM}; letter-spacing:4px;
  text-shadow:0 6px 0 {GREEN}, 0 14px 38px rgba(0,0,0,0.55); }}
.pill, .hbox {{ font-family:'Nunito', sans-serif; font-weight:900; color:{CREAM}; background:{GREEN}; border-radius:999px;
  box-shadow:0 12px 32px rgba(0,0,0,0.35); white-space:nowrap; }}
.pill {{ font-size:44px; padding:14px 34px 17px; border:3px solid rgba(245,184,61,0.55); }}
.hl {{ position:absolute; left:40px; right:40px; top:270px; display:flex; flex-direction:column; align-items:center; gap:14px; opacity:0; }}
.hbox {{ font-size:60px; padding:18px 40px 22px; border-radius:30px; border:3px solid rgba(245,184,61,0.45); }}
.hbox em {{ font-style:normal; color:{AMBER}; }}
.crew .sub {{ font-family:'Nunito', sans-serif; font-weight:800; font-size:40px; color:{CREAM}; background:rgba(23,58,46,0.82);
  padding:10px 28px 13px; border-radius:999px; }}
.fit {{ position:absolute; left:60px; top:250px; display:flex; flex-direction:column; gap:12px; opacity:0; }}
.fhead, .ehead {{ font-family:'Bebas Neue', sans-serif; font-size:74px; letter-spacing:3px; color:{GREEN}; background:{AMBER};
  padding:6px 26px 2px; border-radius:16px; align-self:flex-start; box-shadow:0 10px 26px rgba(0,0,0,0.3); }}
.fi, .ei {{ font-family:'Nunito', sans-serif; font-weight:900; font-size:48px; color:{CREAM}; background:rgba(23,58,46,0.92);
  padding:10px 28px 13px; border-radius:22px; align-self:flex-start; opacity:0; box-shadow:0 10px 26px rgba(0,0,0,0.3); white-space:nowrap; }}
.fi b {{ color:{AMBER}; }}
.ev {{ position:absolute; left:0; right:44px; top:250px; display:flex; flex-direction:column; align-items:flex-end; gap:14px; opacity:0; }}
.ev .ehead {{ align-self:flex-end; }}
.ev .ei {{ align-self:flex-end; font-size:52px; }}
.endc {{ position:absolute; inset:0; background:{CREAM}; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:34px; opacity:0; }}
.logo {{ width:560px; height:560px; border-radius:50%; background:#fff; box-shadow:0 22px 60px rgba(23,58,46,0.25); }}
.etitle {{ font-family:'Bebas Neue', sans-serif; font-size:118px; line-height:0.95; color:{GREEN}; text-align:center; letter-spacing:3px; }}
.eline {{ font-family:'Nunito', sans-serif; font-weight:800; font-size:42px; color:{TEAL}; }}
.ebtn {{ font-family:'Nunito', sans-serif; font-weight:900; font-size:56px; color:{GREEN}; background:{AMBER}; padding:18px 56px 22px; border-radius:999px;
  box-shadow:0 14px 34px rgba(23,58,46,0.25); }}
.esmall {{ font-family:'Nunito', sans-serif; font-weight:800; font-size:34px; color:rgba(23,58,46,0.75); }}
"""
index = f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={W}, height={H}" />
    <title>The Tipsy Tui caravan ad overlay</title>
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
"""
open("index.html", "w").write(index)
print("TOTAL", TOTAL, "cut ends", CUT_END)
for k, v in S.items(): print(k, round(v[0], 2), round(v[1], 2), end=" | ")
