#!/usr/bin/env python3
"""Agency story (JoeyMade) Part 3 file: captions + animated cards, no cuts; two swears beeped in the audio."""
import json, html, difflib, re
W, H, FPS = 1080, 1920, 30
TOTAL = 2554 / 30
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
exec(open("anim.py").read())
for gi, (s, e, c) in enumerate(SUB):
    over.append(f'<div class="sub" id="s{gi}"><p>{esc(" ".join(w["text"] for w in c))}</p></div>')
    js.append(f'tl.set("#s{gi}", {{ opacity: 0 }}, 0); tl.set("#s{gi}", {{ opacity: 1 }}, {T(s)}); tl.set("#s{gi}", {{ opacity: 0 }}, {T(e)});')
js.append(f'tl.set({{}}, {{}}, {T(TOTAL)});')
css = f"""
* {{ margin:0; padding:0; box-sizing:border-box; }}
html, body {{ width:{W}px; height:{H}px; overflow:hidden; background:transparent; }}
#root {{ position:relative; width:100%; height:100%; overflow:hidden; background:transparent; font-family:'Montserrat', sans-serif; }}
.pill {{ position:absolute; top:110px; left:0; right:0; margin:auto; width:max-content; font-weight:900; font-size:52px; color:#000; background:#FFD60A; border:6px solid #000; border-radius:999px; padding:14px 38px; box-shadow:0 10px 0 #000; }}
.pill.red {{ background:#fff; }}
.card {{ position:absolute; top:60px; left:0; right:0; margin:auto; width:900px; background:#fff; border:6px solid #000; border-radius:34px; box-shadow:0 12px 0 #000; padding:22px 32px; text-align:center; color:#111; }}
.kick {{ display:inline-block; font-weight:900; font-size:30px; letter-spacing:3px; color:#fff; background:#E8590C; border-radius:999px; padding:6px 22px; }}
.big {{ font-weight:900; font-size:88px; line-height:0.98; margin:12px 0 4px; letter-spacing:-1px; }}
.big2 {{ font-weight:900; font-size:76px; line-height:0.98; margin:10px 0 14px; letter-spacing:-1px; }}
.eb {{ font-weight:900; font-size:84px; line-height:1; margin:12px 0 16px; color:#E8590C; -webkit-text-stroke:3px #000; paint-order:stroke fill; }}
.lh {{ font-weight:900; font-size:32px; letter-spacing:3px; color:#E8590C; margin-bottom:12px; }}
.chips {{ display:flex; justify-content:center; gap:16px; flex-wrap:wrap; }}
.row3 {{ position:absolute; top:150px; left:0; right:0; display:flex; justify-content:center; align-items:center; gap:18px; }}
.chip {{ display:inline-block; font-weight:900; font-size:42px; color:#000; background:#FFD60A; border:5px solid #000; border-radius:18px; padding:8px 22px; box-shadow:0 8px 0 #000; }}
.chip.w {{ background:#fff; }} .chip.g {{ background:#22C55E; color:#fff; -webkit-text-stroke:2px #000; paint-order:stroke fill; }}
.chip.r {{ background:#E03131; color:#fff; -webkit-text-stroke:2px #000; paint-order:stroke fill; }} .chip.red {{ background:#fff; }}
.vs {{ font-weight:900; font-size:48px; color:#fff; -webkit-text-stroke:8px #000; paint-order:stroke fill; }}
.gets {{ top:40px; width:980px; padding:16px 20px; }}
.tks {{ display:flex; justify-content:center; flex-wrap:wrap; gap:10px 12px; }}
.tk {{ display:inline-flex; align-items:center; gap:8px; font-weight:900; font-size:34px; background:#f3f3f3; border:4px solid #000; border-radius:14px; padding:4px 14px; }}
.tk b {{ display:inline-flex; align-items:center; justify-content:center; width:34px; height:34px; border-radius:9px; background:#22C55E; color:#fff; font-size:26px; }}
.ladder {{ text-align:left; width:860px; }}
.ladder .lh {{ text-align:center; }}
.st {{ display:flex; align-items:center; gap:16px; font-weight:800; font-size:42px; padding:10px 0; border-top:3px solid #eee; }}
.no {{ display:inline-flex; align-items:center; justify-content:center; width:50px; height:50px; border-radius:50%; background:#000; color:#fff; font-weight:900; font-size:30px; flex:none; }}
.pr {{ margin-left:auto; font-weight:900; font-size:44px; color:#fff; background:#22C55E; border:4px solid #000; border-radius:12px; padding:2px 14px; -webkit-text-stroke:2px #000; paint-order:stroke fill; }}
.board {{ top:24px; width:900px; padding:16px 30px; text-align:left; }}
.board .lh {{ text-align:center; margin-bottom:4px; font-size:28px; }}
.br, .tot, .pr2 {{ display:flex; align-items:center; justify-content:space-between; font-weight:800; font-size:40px; padding:6px 0; border-top:3px solid #eee; }}
.br b, .pr2 b {{ font-weight:900; font-size:46px; }}
.tot {{ border-top:5px solid #000; font-weight:900; }}
.tot b {{ font-size:56px; color:#E8590C; -webkit-text-stroke:2px #000; paint-order:stroke fill; }}
.pl {{ top:24px; width:900px; padding:16px 30px; text-align:left; }}
.pr2.neg b {{ color:#E03131; }}
.profit {{ display:flex; align-items:center; justify-content:space-between; margin-top:8px; padding:8px 20px; background:#22C55E; border:5px solid #000; border-radius:18px; }}
.profit span {{ font-weight:900; font-size:46px; color:#fff; -webkit-text-stroke:2px #000; paint-order:stroke fill; letter-spacing:2px; }}
.profit b {{ font-weight:900; font-size:88px; line-height:1; color:#fff; -webkit-text-stroke:4px #000; paint-order:stroke fill; }}
.stamp {{ position:absolute; right:-20px; bottom:-34px; font-weight:900; font-size:30px; color:#000; background:#FFD60A; border:4px solid #000; border-radius:12px; padding:4px 14px; }}
.end {{ width:760px; top:90px; }}
.had {{ width:940px; padding:18px 26px; }}
.hg {{ display:grid; grid-template-columns:1fr 1fr; gap:8px 16px; text-align:left; }}
.hr {{ display:flex; align-items:center; gap:12px; font-weight:800; font-size:34px; line-height:1.1; }}
.ic {{ display:inline-flex; align-items:center; justify-content:center; width:44px; height:44px; border-radius:11px; border:4px solid #000; color:#fff; font-weight:900; font-size:28px; flex:none; }}
.ic.x {{ background:#E03131; }} .ic.t {{ background:#22C55E; }} .ic.s {{ background:#FFD60A; font-size:22px; }}
.price, .stats {{ width:820px; text-align:left; padding:18px 32px; }}
.price .lh, .stats .lh, .trial .lh {{ text-align:center; }}
.pq, .ptot {{ display:flex; align-items:center; justify-content:space-between; font-weight:800; font-size:40px; padding:6px 0; border-top:3px solid #eee; }}
.pq b {{ font-weight:900; font-size:46px; }}
.ptot {{ border-top:5px solid #000; font-weight:900; }}
.ptot b {{ font-size:72px; line-height:1; color:#22C55E; -webkit-text-stroke:3px #000; paint-order:stroke fill; }}
.proof {{ width:940px; }}
.sp {{ margin-top:14px; }}
.trial {{ width:960px; text-align:left; padding:18px 28px; }}
.tq {{ font-weight:800; font-size:38px; padding:8px 0; border-top:3px solid #eee; }}
.tq.hot {{ color:#fff; background:#22C55E; border:4px solid #000; border-radius:14px; padding:6px 14px; margin-top:6px; -webkit-text-stroke:1.5px #000; paint-order:stroke fill; }}
.bub {{ position:absolute; top:240px; left:60px; max-width:760px; font-weight:900; font-size:48px; color:#000; background:#fff; border:6px solid #000; border-radius:30px 30px 30px 6px; padding:16px 30px; box-shadow:0 10px 0 #000; }}
.bub.b2 {{ top:380px; left:auto; right:60px; border-radius:30px 30px 6px 30px; background:#FFD60A; }}
.notif {{ position:absolute; top:60px; left:0; right:0; margin:auto; width:900px; background:rgba(245,245,247,0.97); border-radius:40px; padding:22px 32px; box-shadow:0 20px 50px rgba(0,0,0,0.45); color:#111; }}
.nh {{ display:flex; align-items:center; gap:14px; font-size:30px; color:#666; }}
.na {{ display:inline-flex; width:52px; height:52px; border-radius:14px; background:#22C55E; align-items:center; justify-content:center; font-size:32px; }}
.nh b {{ letter-spacing:2px; color:#444; }} .nw {{ margin-left:auto; }}
.nb {{ font-weight:800; font-size:40px; margin-top:10px; }}
.nv {{ font-weight:900; font-size:96px; line-height:1; color:#22C55E; -webkit-text-stroke:3px #000; paint-order:stroke fill; margin-top:4px; }}
.row3.lo {{ top:390px; }} .row3.lo2 {{ top:270px; }}
.plus {{ font-weight:900; font-size:56px; color:#fff; -webkit-text-stroke:8px #000; paint-order:stroke fill; }}
.stampbig {{ position:absolute; top:380px; left:0; right:0; margin:auto; width:max-content; font-weight:900; font-size:64px; color:#000; background:#FFD60A; border:6px solid #000; border-radius:20px; padding:10px 34px; box-shadow:0 10px 0 #000; }}
.pill.tag {{ top:70px; font-size:44px; background:#fff; }}
.stats {{ top:60px; }}
.sw {{ position:absolute; top:300px; left:120px; font-size:170px; line-height:1; }}
.sw.w2 {{ left:auto; right:120px; }}
.calls {{ width:960px; }}
.calls .chip {{ font-size:38px; }}
.sub {{ position:absolute; left:30px; right:30px; top:1360px; height:160px; display:flex; align-items:center; justify-content:center; opacity:0; }}
.sub p {{ font-weight:900; font-size:64px; line-height:1.12; color:#fff; text-align:center; white-space:nowrap; -webkit-text-stroke:11px #000; paint-order:stroke fill; }}
"""
open("index.html", "w").write(f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={W}, height={H}" />
    <title>Agency story part 3</title>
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
