#!/usr/bin/env python3
"""Stride: plain captions only (no animation) over untouched footage. White Montserrat, black outline, phrase cards that cut on/off."""
import json, html
W, H = 1080, 1920
TOTAL = 53.367  # 1600 source frames (+1 so the overlay never runs short)
raw = json.load(open("words.json"))
FIX = {(33.44, "organic."): "organic", (34.15, "Content."): "content.", (44.39, "hosting"): "posting"}
words = [dict(text=FIX.get((t, w), w), t=t) for w, t in raw]
LINES = """I said to myself
I'd post on this account
every single day,
and it's day two
and I've already failed.
I'm not normally
a perfectionist.
I've posted hundreds
of videos this year
and never thought twice
about posting them.
But the last video,
I edited it,
cut it,
changed it.
Deleted it,
hated it.
I just couldn't get
something that I liked.
In yesterday's video,
I fell into
the same trap.
But the truth is,
I've owned this account
for over six months
and I still haven't
posted anything.
I don't know
what my angle is,
I don't know
what I should run through.
I felt I wasn't
further enough
in the business
to gain any traction,
and I was worried
that one bad month
would cause me
to go get a job.
But the reality is,
at the end
of November,
I'd spent over $10,000
in ads
to business pages
with no organic content.
I'm literally
losing money.
And if I was
to talk to a client
about their business,
that's the first thing
that I would change.
So I think
the focus for me
is not trying
to build something
that is fake
and just going through
absolutely everything,
posting it all.
The wins,
losses,
decision making,
failing.
Failing in private
is pretty hard,
but failing in public
is going to be
even harder.
But I've just got
to take it
in my stride.""".split("\n")
chunks, k = [], 0
for line in LINES:
    n = len(line.split()); c = words[k:k + n]
    assert " ".join(x["text"] for x in c) == line, (line, [x["text"] for x in c]); chunks.append(c); k += n
assert k == len(words)
SUB = []
for ci, c in enumerate(chunks):
    s = max(0.0, c[0]["t"] - 0.05); nx = chunks[ci + 1][0]["t"] - 0.05 if ci + 1 < len(chunks) else TOTAL
    SUB.append((round(s, 3), round(min(nx, c[-1]["t"] + 0.9, TOTAL), 3), " ".join(x["text"] for x in c)))
divs = "\n".join(f'      <div class="sub" id="c{i}"><p>{html.escape(t)}</p></div>' for i, (s, e, t) in enumerate(SUB))
js = "\n".join(f'      tl.set("#c{i}", {{ opacity: 1 }}, {s}); tl.set("#c{i}", {{ opacity: 0 }}, {e});' for i, (s, e, t) in enumerate(SUB))
open("index.html", "w").write(f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={W}, height={H}" />
    <title>Stride captions</title>
    <script src="assets/vendor/gsap.min.js"></script>
    <style>
      * {{ margin:0; padding:0; box-sizing:border-box; }}
      html, body {{ width:{W}px; height:{H}px; overflow:hidden; background:transparent; }}
      #root {{ position:relative; width:100%; height:100%; overflow:hidden; background:transparent; font-family:'Montserrat', sans-serif; }}
      .sub {{ position:absolute; left:40px; right:40px; top:1340px; height:230px; display:flex; align-items:center; justify-content:center; opacity:0; }}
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
