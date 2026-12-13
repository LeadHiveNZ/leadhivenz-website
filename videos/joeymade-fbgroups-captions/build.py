#!/usr/bin/env python3
"""Fb groups: plain captions only (no animation) over untouched footage. White Montserrat, black outline, phrase cards that cut on/off."""
import json, html
W, H = 1080, 1920
TOTAL = 48.067  # 1441 source frames (+1 so the overlay never runs short)
raw = json.load(open("words.json"))
FIX = {(15.2, "know"): "no", (15.44, "II,"): "AI,", (21.2, "Host."): "hosts."}
words = [dict(text=FIX.get((t, w), w), t=t) for w, t in raw]
LINES = """I've spent over
$60,000 in ads
in the last six months
and still the best tool
I've ever used
is Facebook groups.
The best thing
about Facebook groups
is you get a real idea
on what people
are interested in
within that area
or within that niche.
And people in
the older demographic
are using these daily.
Best way to get
interaction
on Facebook groups
is no AI,
ask questions
and act like
you're a local.
For example,
I'm launching
a fixed price
maintenance app
for Airbnb hosts.
So I'm on this
Queenstown Airbnb
host community page,
and every single day
someone's asking
for a short
stay cleaner.
So now I'm going
to join
every community page
in Queenstown
and every page
that has something
to do with Airbnb,
and I'm going to post
about cleaning.
So you can see here
I've referenced
the problem,
which is cleaning,
but I've also said
what else we do.
And then I'll put
hey everyone
and comment or DM me
so it doesn't look
like I'm selling
anything.
I'll copy
and paste that
and put it on every
community group
in Queenstown
and we'll see
how it goes.
Stay tuned
for part two.""".split("\n")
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
    <title>Fb groups captions</title>
    <script src="assets/vendor/gsap.min.js"></script>
    <style>
      * {{ margin:0; padding:0; box-sizing:border-box; }}
      html, body {{ width:{W}px; height:{H}px; overflow:hidden; background:transparent; }}
      #root {{ position:relative; width:100%; height:100%; overflow:hidden; background:transparent; font-family:'Montserrat', sans-serif; }}
      .sub {{ position:absolute; left:40px; right:40px; top:1390px; height:230px; display:flex; align-items:center; justify-content:center; opacity:0; }}
      .sub p {{ font-weight:900; font-size:66px; line-height:1.12; color:#fff; text-align:center; white-space:nowrap; -webkit-text-stroke:11px #000; paint-order:stroke fill; }}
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
