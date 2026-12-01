#!/usr/bin/env python3
"""HostFix 'New ad': animation layer only (B-roll app screens, text cards, subtitles), rendered with transparency
and composited onto the untouched HDR footage: no cuts, no zoom, audio copied byte-for-byte.
Times are source seconds (= output seconds). Face sits ~y 600-1500; ceiling above is free for text cards."""
import json, html

W, H, TOTAL = 1080, 1920, 40.367
PLUM, LIME, CREAM = "#3b1e3f", "#d4f23a", "#f5f2ea"
esc = lambda s: html.escape(s, quote=True)
def T(x): return f"{x:.3f}"

# ------------------------------------------------------------------ words (verbatim; mishearings fixed from re-listens)
raw = json.load(open("words.json"))
FIX = {"Monica": "Wānaka", "block": "blocked", "trading.": "tradie.", "Best": "Best", "clean": "clean"}
words, i = [], 0
while i < len(raw):
    txt, nxt = raw[i]["text"], raw[i + 1]["text"] if i + 1 < len(raw) else ""
    st = raw[i]["start"]
    if txt == "Host" and nxt.startswith("Fix"):
        txt = "HostFix"; i += 1
    elif txt == "to" and nxt == "back" and st > 20:          # "you've got a backup within 15 minutes"
        words.append(dict(text="a", t=st)); txt = "backup"; i += 2
        words.append(dict(text=txt, t=raw[i - 1]["start"])); txt = None
    elif txt == "you" and nxt == "clean" and st > 26:         # "your cleaners or your guests can book it"
        words.append(dict(text="your", t=st)); words.append(dict(text="cleaners", t=raw[i + 1]["start"]))
        i += 3; txt = None
        words.append(dict(text="or", t=raw[i - 1]["start"] + 0.2))
    elif txt == "all" and nxt == "your" and st > 27:
        i += 1; continue
    elif txt == "minutes," and st > 22:
        txt = "minutes."
    elif txt == "booked," and st > 23:
        txt = "It's booked,"
    elif txt == "go," and st > 24:
        txt = "go."
    elif txt == "trusted," and st > 24:
        txt = "Trusted,"
    if txt is not None:
        words.append(dict(text=FIX.get(txt, txt), t=st))
    i += 1
words[0]["t"] = max(words[0]["t"], 0.1)
for k in range(1, len(words)):
    words[k]["t"] = max(words[k]["t"], words[k - 1]["t"] + 0.06)
def at(word, after=0.0):
    return next(w["t"] for w in words if w["text"].lower().strip(",.?!") == word and w["t"] >= after)

# ------------------------------------------------------------------ subtitle chunks (<= 2 lines)
chunks, cur = [], []
for k, w in enumerate(words):
    cur.append(w)
    nxt = words[k + 1] if k + 1 < len(words) else None
    n = len(" ".join(x["text"] for x in cur)); nn = n + 1 + len(nxt["text"]) if nxt else 0
    if nxt is None or (w["text"][-1] in ".,?" and n >= 18) or w["text"][-1] in ".?" or nn > 32 or nxt["t"] - w["t"] > 0.75:
        chunks.append(cur); cur = []
SUB = []
for ci, c in enumerate(chunks):
    s = c[0]["t"] - 0.04
    nx = chunks[ci + 1][0]["t"] - 0.04 if ci + 1 < len(chunks) else TOTAL
    SUB.append((s, min(nx, c[-1]["t"] + 0.9), c))

over, js = [], []
def fade_in(sel, a, dy=0, dur=0.4):
    js.append(f'tl.set("{sel}", {{ opacity: 0, y: {dy} }}, 0);')
    js.append(f'tl.to("{sel}", {{ opacity: 1, y: 0, duration: {dur}, ease: "power2.out" }}, {T(a)});')
def fade_out(sel, b, dur=0.3):
    js.append(f'tl.to("{sel}", {{ opacity: 0, duration: {dur}, ease: "power1.in" }}, {T(b - dur)});')
    js.append(f'tl.set("{sel}", {{ visibility: "hidden" }}, {T(b)});')

# ------------------------------------------------------------------ text cards over the ceiling (face stays visible)
def card(cid, inner, a, b, cls=""):
    over.append(f'<div class="tc {cls}" id="{cid}"><div class="tbox">{inner}</div></div>')
    fade_in(f"#{cid}", a, 14)
    if b is not None: fade_out(f"#{cid}", b)
card("t1", 'Property managers &amp; Airbnb owners', 0.12, at("hostfix") - 0.1, "small")
card("t2", 'Now live in <em>Queenstown &amp; Wānaka</em>', 2.40, at("hostfix") - 0.1)
# the three problems, stacking as they are said
CH = [("c1", "🚿 Shower leak", at("shower")), ("c2", "🪠 Blocked drain", at("blocked")), ("c3", "🧹 Urgent clean before the next guests", at("urgent"))]
over.append('<div class="chips" id="chips">' + "".join(f'<div class="chip" id="{cid}">{esc(t)}</div>' for cid, t, _ in CH) + '</div>')
for cid, _, a in CH: fade_in(f"#{cid}", a - 0.05, 12, 0.35)
fade_out("#chips", at("can", 9.5) + 0.25)
card("t3", 'Book a tradie <em>you already trust</em>', at("tradesman") - 0.1, at("they're") - 0.1)
card("t4", '⭐ Your tradie gets <em>first priority</em>', at("they're") - 0.05, at("and", 19.5) - 0.05)
card("t5", 'Get your properties <em>listed</em>', at("finding") - 0.1, at("click", 37) - 0.1)
card("t6", 'Tap the link below <em>👇</em>', at("click", 37) - 0.05, None)

# ------------------------------------------------------------------ B-roll: app screens over a plum scrim
BR = [("b1", "home.png", "HostFix is <em>live</em>", at("hostfix") - 0.05, at("that") - 0.02),
      ("b2", "prices.png", "One click · <em>fixed price</em>", at("one", 10) - 0.25, at("if", 13) - 0.02),
      ("b3", "sms.png", "Backup tradie in <em>15 min</em>", at("can't") - 0.1, at("best") - 0.25),
      ("b4", "qr.png", "Cleaners &amp; guests can <em>report it</em>", at("best") - 0.25, at("and", 29) - 0.05),
      ("b5", "goahead.png", "Nothing's booked till <em>you say yes</em>", at("and", 29) - 0.05, at("if", 31.8) - 0.02)]
# scrim spans touching B-roll runs so back-to-back screens swap without the footage flashing between them
runs = []
for _, _, _, a, b in BR:
    if runs and a - runs[-1][1] < 0.6: runs[-1][1] = b
    else: runs.append([a, b])
for k, (a, b) in enumerate(runs):
    over.append(f'<div class="scrim" id="sc{k}"></div>')
    fade_in(f"#sc{k}", a, 0, 0.35); fade_out(f"#sc{k}", b, 0.35)
for bid, img, label, a, b in BR:
    over.append(f'<div class="br" id="{bid}"><div class="blabel">{label}</div><img class="phone" src="assets/{img}" alt="" /></div>')
    fade_in(f"#{bid}", a, 50, 0.45)
    js.append(f'tl.to("#{bid} .phone", {{ y: -18, duration: {T(b - a)}, ease: "none" }}, {T(a)});')   # slow, gentle drift
    fade_out(f"#{bid}", b, 0.3)
# the backup screen: second label lands on "trusted, vetted"
over.append(f'<div class="br2" id="b3b"><div class="blabel">Trusted · vetted · <em>ready to go</em></div></div>')
fade_in("#b3b", at("trusted") - 0.05, 10, 0.3); fade_out("#b3b", at("best") - 0.25)
js.append(f'tl.to("#b3 .blabel", {{ opacity: 0, duration: 0.2 }}, {T(at("trusted") - 0.25)});')

# ------------------------------------------------------------------ subtitles (bottom third, above the Reels UI)
for gi, (s, e, c) in enumerate(SUB):
    spans = " ".join(f'<span class="w" id="w{gi}-{wi}">{esc(w["text"])}</span>' for wi, w in enumerate(c))
    over.append(f'<div class="sub" id="s{gi}"><p>{spans}</p></div>')
    js.append(f'tl.set("#s{gi}", {{ opacity: 0 }}, 0);')
    js.append(f'tl.set("#s{gi}", {{ opacity: 1 }}, {T(s)});')
    for wi, w in enumerate(c):
        js.append(f'tl.set("#w{gi}-{wi}", {{ opacity: 0 }}, 0);')
        js.append(f'tl.set("#w{gi}-{wi}", {{ opacity: 1 }}, {T(max(s, w["t"] - 0.03))});')
    js.append(f'tl.set("#s{gi}", {{ opacity: 0, visibility: "hidden" }}, {T(e)});')
js.append(f'tl.set({{}}, {{}}, {T(TOTAL)});')

css = f"""
* {{ margin:0; padding:0; box-sizing:border-box; }}
html, body {{ width:{W}px; height:{H}px; overflow:hidden; background:transparent; }}
#root {{ position:relative; width:100%; height:100%; overflow:hidden; background:transparent; }}
.tc {{ position:absolute; left:60px; right:60px; top:270px; display:flex; justify-content:center; opacity:0; }}
.tc.small {{ top:190px; }}
#t2 {{ top:300px; }}
#t2 .tbox {{ font-size:50px; }}
.tbox {{ background:{PLUM}; color:#fff; font-family:'Nunito', sans-serif; font-weight:900; font-size:58px; line-height:1.15;
  padding:18px 34px 22px; border-radius:30px; text-align:center; white-space:nowrap; box-shadow:0 12px 32px rgba(0,0,0,0.30); }}
.tc.small .tbox {{ font-size:44px; padding:14px 28px 18px; background:rgba(59,30,63,0.92); }}
.tbox em, .blabel em {{ font-style:normal; color:{LIME}; }}
.chips {{ position:absolute; left:0; right:0; top:200px; display:flex; flex-direction:column; align-items:center; gap:14px; }}
.chip {{ background:{CREAM}; color:{PLUM}; font-family:'Nunito', sans-serif; font-weight:900; font-size:46px; padding:12px 30px 15px;
  border-radius:999px; box-shadow:0 10px 26px rgba(0,0,0,0.25); opacity:0; white-space:nowrap; }}
.scrim {{ position:absolute; inset:0; background:rgba(43,22,49,0.62); opacity:0; }}
.br {{ position:absolute; left:0; right:0; top:170px; display:flex; flex-direction:column; align-items:center; gap:26px; opacity:0; }}
.br2 {{ position:absolute; left:0; right:0; top:170px; display:flex; justify-content:center; opacity:0; }}
.blabel {{ background:{PLUM}; color:#fff; font-family:'Nunito', sans-serif; font-weight:900; font-size:52px; padding:14px 32px 18px;
  border-radius:28px; white-space:nowrap; box-shadow:0 12px 32px rgba(0,0,0,0.35); border:3px solid rgba(212,242,58,0.35); }}
.phone {{ width:620px; height:auto; display:block; filter:drop-shadow(0 26px 50px rgba(0,0,0,0.45)); }}
.sub {{ position:absolute; left:70px; right:70px; top:1500px; height:190px; display:flex; align-items:center; justify-content:center; opacity:0; }}
.sub p {{ font-family:'Montserrat', sans-serif; font-weight:800; font-size:66px; line-height:1.16; color:#fff; text-align:center;
  -webkit-text-stroke:10px #000; paint-order:stroke fill; }}
.w {{ opacity:0; }}
"""
index = f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={W}, height={H}" />
    <title>HostFix new ad overlay</title>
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
def stamp(x):
    ms = int(round(x * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s_, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s_:02d},{ms:03d}"
open("captions.srt", "w").write("\n".join(f"{k + 1}\n{stamp(s)} --> {stamp(e)}\n{' '.join(w['text'] for w in c)}\n" for k, (s, e, c) in enumerate(SUB)))
open("transcript.txt", "w").write(" ".join(w["text"] for w in words) + "\n")
print("B-roll:", [(b[0], round(b[3], 2), round(b[4], 2)) for b in BR], "scrim runs:", [[round(a, 2), round(b, 2)] for a, b in runs])
for s, e, c in SUB: print(f"{s:6.2f}-{e:6.2f} {' '.join(w['text'] for w in c)}")
