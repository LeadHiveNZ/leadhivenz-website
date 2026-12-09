#!/usr/bin/env python3
"""Video 2 attempt 2: plain captions only (no animation) over untouched footage. White Montserrat, black outline, phrase cards that cut on/off."""
import json, html
W, H = 1080, 1920
TOTAL = 35.467  # 1063 source frames (+1 so the overlay never runs short)
END_CARD = 33.4  # CapCut end card starts here; no captions over it
raw = json.load(open("words.json"))
FIX = {(16.32, "it."): "it,", (16.63, "Edited"): "edited", (22.23, "to"): "two"}
words = [dict(text=FIX.get((t, w), w), t=t) for w, t in raw]
LINES = """Yesterday's video
is one of the hardest
things I've ever done.
I say that sort of
jokingly because
obviously it was
super easy,
but to be honest,
I've made this account
over six months ago.
I've been umming
and ahing about
what to post,
when to post,
what my angle
is going to be
to the point where
I just haven't made
anything at all.
So, yesterday's video
was the first step.
Watched it
a hundred times,
cut it, edited it,
changed it,
and almost deleted it
after posting.
But the turning point
for me is
I've spent about $10,000
in ads
two business accounts
with no organic content.
I'm literally
wasting my money.
And I've done well
for myself,
but I could be doing
so much better.
So this account
is going to be
real numbers,
real data,
and decision making
day to day.
So follow along
for the journey.""".split("\n")
chunks, k = [], 0
for line in LINES:
    n = len(line.split()); c = words[k:k + n]
    assert " ".join(x["text"] for x in c) == line, (line, [x["text"] for x in c]); chunks.append(c); k += n
assert k == len(words)
SUB = []
for ci, c in enumerate(chunks):
    s = max(0.0, c[0]["t"] - 0.05); nx = chunks[ci + 1][0]["t"] - 0.05 if ci + 1 < len(chunks) else TOTAL
    SUB.append((round(s, 3), round(min(nx, c[-1]["t"] + 0.9, END_CARD), 3), " ".join(x["text"] for x in c)))
divs = "\n".join(f'      <div class="sub" id="c{i}"><p>{html.escape(t)}</p></div>' for i, (s, e, t) in enumerate(SUB))
js = "\n".join(f'      tl.set("#c{i}", {{ opacity: 1 }}, {s}); tl.set("#c{i}", {{ opacity: 0 }}, {e});' for i, (s, e, t) in enumerate(SUB))
open("index.html", "w").write(f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={W}, height={H}" />
    <title>Vid 2 captions</title>
    <script src="assets/vendor/gsap.min.js"></script>
    <style>
      * {{ margin:0; padding:0; box-sizing:border-box; }}
      html, body {{ width:{W}px; height:{H}px; overflow:hidden; background:transparent; }}
      #root {{ position:relative; width:100%; height:100%; overflow:hidden; background:transparent; font-family:'Montserrat', sans-serif; }}
      .sub {{ position:absolute; left:40px; right:40px; top:1290px; height:230px; display:flex; align-items:center; justify-content:center; opacity:0; }}
      .sub p {{ font-weight:900; font-size:72px; line-height:1.12; color:#fff; text-align:center; -webkit-text-stroke:11px #000; paint-order:stroke fill; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-width="{W}" data-height="{H}" data-duration="{TOTAL}">
{divs}
    </div>
    <script>
      const tl = gsap.timeline({{ paused: true }});
{js}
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
open("captions.srt", "w").write("\n".join(f"{k + 1}\n{stamp(s)} --> {stamp(e)}\n{t}\n" for k, (s, e, t) in enumerate(SUB)))
open("transcript.txt", "w").write(" ".join(w["text"] for w in words) + "\n")
print(len(SUB), "captions"); [print(s, e, t) for s, e, t in SUB]
