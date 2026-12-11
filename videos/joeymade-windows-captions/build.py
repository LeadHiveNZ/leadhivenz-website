#!/usr/bin/env python3
"""Windows: plain captions only (no animation) over untouched footage. White Montserrat, black outline, phrase cards that cut on/off."""
import json, html
W, H = 1080, 1920
TOTAL = 90.933  # 2727 source frames (+1 so the overlay never runs short)
raw = json.load(open("words.json"))
FIX = {(20.64, "flyers."): "flyers", (34.83, "4.30"): "4:30"}
words = [dict(text=FIX.get((t, w), w), t=t) for w, t in raw]
LINES = """I started a cleaning business
when I was 19.
This is why
I'd never do it again.
I was working at a carpet shop,
and one of our main jobs
was washing the windows.
A lady came in
who had just retired
her window cleaning business
and gave us a few
well-needed pointers.
Also, I offered to drop off
some window cleaning equipment.
We talked through
some carpet options.
My job was to also
measure the house
for the carpet.
Ended up ringing
my colleague back up
after looking at the equipment,
and we decided
to go in and buy it.
We went and printed out
some flyers
and then popped them
in letterboxes
and also went out
on the weekend
and did some door knocking.
We made like $500 each
in a day
and we couldn't believe
how easy it was.
My colleague
who's a good mate of mine
ended up going to Europe.
I decided
to register the business.
Weekdays, weekends,
posted ads,
went and door knocked,
wake up at 4:30 in the morning
for my first job,
do that till 8 o'clock.
From 8 o'clock
I'd work till 5pm
selling carpet
and from 5pm
I'd wash windows.
So obviously
this wasn't very sustainable,
but now I had
a pretty good customer base
and a pretty good
sales process.
I put a job out
on my Instagram,
hired a couple of mates,
scheduled work around them.
I'd be able to go to work
and sometimes I'd help
with the odd clean.
But what happened next
is why I'd never do it again.
When you hire someone
for the first time,
you have the exact
same expectations for them
as you have for yourself.
You think they're going
to get there on time.
They're going to have
the same customer service
that you do.
You think they're going
to have the same
attention to detail.
And you also think
they're not going
to pull any sick days.
That mentality
was my first mistake.
But all the day
I'd be answering phone calls
about jobs gone wrong,
giving refunds,
telling them that I'd personally
come out and do
the jobs myself.
And one weekend,
the person who was working for me
called in sick three days.
I was working
hundreds of hours,
driving around,
fixing jobs that went wrong.
So yeah,
starting a business
is pretty cool.
You can get some income
on the side,
but you've got to make sure
that you enjoy the work.
And doing something
that you dislike
is just never going to work.""".split("\n")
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
    <title>Windows captions</title>
    <script src="assets/vendor/gsap.min.js"></script>
    <style>
      * {{ margin:0; padding:0; box-sizing:border-box; }}
      html, body {{ width:{W}px; height:{H}px; overflow:hidden; background:transparent; }}
      #root {{ position:relative; width:100%; height:100%; overflow:hidden; background:transparent; font-family:'Montserrat', sans-serif; }}
      .sub {{ position:absolute; left:40px; right:40px; top:1080px; height:230px; display:flex; align-items:center; justify-content:center; opacity:0; }}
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
