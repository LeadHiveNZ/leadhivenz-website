#!/usr/bin/env python3
"""HostFix cold calls: plain JoeyMade captions (white, black outline) over the untouched video. Caroline's name is beeped in the audio."""
import html
W, H, TOTAL = 1080, 1920, 2627 / 30
exec(open("lines.py").read())
esc = lambda s: html.escape(s, quote=True)
T = lambda x: f"{x:.3f}"
over, js = [], []
for i, (txt, a, b) in enumerate(L):
    s = max(0, a - 0.04); nx = L[i + 1][1] - 0.04 if i + 1 < len(L) else TOTAL
    e = min(nx, b + 0.7) if i + 1 < len(L) else min(TOTAL, b + 1.0)
    over.append(f'<div class="sub" id="s{i}"><p>{esc(txt)}</p></div>')
    js.append(f'tl.set("#s{i}", {{ opacity: 0 }}, 0); tl.set("#s{i}", {{ opacity: 1 }}, {T(s)}); tl.set("#s{i}", {{ opacity: 0 }}, {T(e)});')
js.append(f"tl.set({{}}, {{}}, {T(TOTAL)});")
css = f"""
* {{ margin:0; padding:0; box-sizing:border-box; }}
html, body {{ width:{W}px; height:{H}px; overflow:hidden; background:transparent; }}
#root {{ position:relative; width:100%; height:100%; overflow:hidden; background:transparent; font-family:'Montserrat', sans-serif; }}
.sub {{ position:absolute; left:50px; right:50px; top:1300px; height:180px; display:flex; align-items:center; justify-content:center; opacity:0; }}
.sub p {{ font-weight:900; font-size:64px; line-height:1.1; color:#fff; text-align:center; text-wrap:balance; -webkit-text-stroke:11px #000; paint-order:stroke fill; }}
"""
open("index.html", "w").write(f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={W}, height={H}" />
    <title>HostFix cold calls captions</title>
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
open("captions.srt", "w").write("\n".join(f"{k + 1}\n{st(max(0, a - 0.04))} --> {st(b + 0.7)}\n{t}\n" for k, (t, a, b) in enumerate(L)))
print(len(L), "captions")
