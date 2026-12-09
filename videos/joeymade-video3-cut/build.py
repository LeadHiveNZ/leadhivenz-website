#!/usr/bin/env python3
"""JoeyMade Video 3: captions over the quick-cut footage (cut.mkv, 1146 frames @30).
White Montserrat with black outline (brand style); words pop on as they're spoken (no motion)."""
import json, html
W, H = 1080, 1920
TOTAL = 38.233  # 1146 cut frames (+1 so the overlay never runs short)
words = [dict(text=w, t=t) for w, t in json.load(open("words.json"))]
LINES = """Yesterday's video
is one of the hardest
things that I've
ever done.
And I don't mean that
literally, obviously,
but I must have
watched it at least
fifty times,
edited it, changed it,
made it shorter,
then made it
longer again.
I woke up this morning
and I genuinely
hated it.
But the truth is
I've owned this account
for over six months
and I still haven't
posted anything.
And at the end
of November
I'd spent over 10 grand
in Meta ads
to business pages
with no
organic content.
An ad that leads you
to a page full of
AI carousels
and graphics
is never going
to do well.
So instead of posting
on multiple different
platforms with
multiple different
businesses,
I've decided to make
JoeyMade.
I've decided this
account's going to go
through everything.
The wins, the losses,
and everything
in between.
Because I'm building
everything from scratch,
it's going to be
an absolute
roller coaster.
So as always,
follow along
for the journey.""".split("\n")
chunks, k = [], 0
for line in LINES:
    n = len(line.split()); c = words[k:k + n]
    assert " ".join(x["text"] for x in c) == line, (line, [x["text"] for x in c]); chunks.append(c); k += n
assert k == len(words)
KEY = set()  # all white, JoeyMade style
SUB = []
for ci, c in enumerate(chunks):
    s = max(0.0, c[0]["t"] - 0.05); nx = chunks[ci + 1][0]["t"] - 0.05 if ci + 1 < len(chunks) else TOTAL
    SUB.append((round(s, 3), round(min(nx, c[-1]["t"] + 0.9, TOTAL), 3), c))
divs, js = [], []
for i, (s, e, c) in enumerate(SUB):
    spans = " ".join(f'<span class="w{" key" if x["text"].lower() in KEY else ""}" id="w{i}-{j}">{html.escape(x["text"])}</span>' for j, x in enumerate(c))
    divs.append(f'      <div class="sub" id="c{i}"><p>{spans}</p></div>')
    js.append(f'      tl.set("#c{i}", {{ opacity: 1 }}, {s}); tl.set("#c{i}", {{ opacity: 0 }}, {e});')
    for j, x in enumerate(c):
        js.append(f'      tl.set("#w{i}-{j}", {{ opacity: 0 }}, 0); tl.set("#w{i}-{j}", {{ opacity: 1 }}, {max(s, round(x["t"] - 0.03, 3))});')
open("index.html", "w").write(f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={W}, height={H}" />
    <title>Video 3 captions</title>
    <script src="assets/vendor/gsap.min.js"></script>
    <style>
      * {{ margin:0; padding:0; box-sizing:border-box; }}
      html, body {{ width:{W}px; height:{H}px; overflow:hidden; background:transparent; }}
      #root {{ position:relative; width:100%; height:100%; overflow:hidden; background:transparent; font-family:'Montserrat', sans-serif; }}
      .sub {{ position:absolute; left:40px; right:40px; top:1300px; height:240px; display:flex; align-items:center; justify-content:center; opacity:0; }}
      .sub p {{ font-weight:900; font-size:74px; line-height:1.12; color:#fff; text-align:center; -webkit-text-stroke:11px #000; paint-order:stroke fill; }}
      .w {{ opacity:0; }}
      .w.key {{ color:#ffd23f; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-width="{W}" data-height="{H}" data-duration="{TOTAL}">
{chr(10).join(divs)}
    </div>
    <script>
      const tl = gsap.timeline({{ paused: true }});
{chr(10).join(js)}
      tl.set({{}}, {{}}, {TOTAL});
      window.__timelines["main"] = tl;
      tl.seek(0);
    </script>
  </body>
</html>
""")
def stamp(x):
    ms = int(round(x * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s_, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s_:02d},{ms:03d}"
open("captions.srt", "w").write("\n".join(f"{k + 1}\n{stamp(s)} --> {stamp(e)}\n{' '.join(x['text'] for x in c)}\n" for k, (s, e, c) in enumerate(SUB)))
open("transcript.txt", "w").write(" ".join(w["text"] for w in words) + "\n")
print(len(SUB), "captions")
