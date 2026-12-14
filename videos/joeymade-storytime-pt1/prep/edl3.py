"""Story-time EDL: best take of each line from 7717 + 7718. Cuts only at sentence/phrase ends.
Each piece = (clip, first-word start, last-word start); end found from the audio energy after the last word."""
import json, numpy as np, wave
PRE, POST, F = 0.05, 0.06, 30
CLAMP, SQ_MIN, SQ_KEEP = 0.10, 30, 0.06   # tighter: pauses >=0.30s squeezed to ~0.12s
P = [("7717", 0.32, 6.16),    # This is a story time ... only one of its kind in New Zealand.
     ("7717", 12.00, 13.92),  # And then I went to Australia and there was fucking heaps of them.
     ("7717", 25.76, 29.52),  # I was working in car sales at the time ... when you leave.
     ("7717", 29.76, 31.20),  # You know, they're kind of like, fuck you, you're leaving.
     ("7717", 51.04, 54.08),  # In car sales, you're working 10-hour days, six, seven days a week,
     ("7717", 55.36, 56.08),  # So you get pretty bored.
     ("7717", 63.59, 66.15),  # And at the time, I just created the website for the Tipsy Tui.
     ("7717", 67.03, 67.35),  # And I thought
     ("7717", 68.39, 69.03),  # it was pretty easy.
     ("7717", 81.91, 90.15),  # So what I did was I created a really basic Christchurch plumbing page ... what the lead was.
     ("7717", 101.25, 103.01), # As I was leaving New Zealand, the list started to grow.
     ("7717", 103.73, 105.65), # It was at the point where I was getting one a day.
     ("7717", 124.76, 133.08), # So, right before my flight ... no one really gauged much interest.
     ("7718", 9.76, 11.28),   # And I had about 12 leads at that stage.
     ("7718", 11.92, 14.24),  # And I said, I'm getting a lead a day coming through here.
     ("7718", 24.60, 27.16),  # And to be honest, I pitched the exact same pricing that I have right now.
     ("7718", 37.00, 41.95),  # Which is crazy because surely after having over 30 clients ... changed your offer.
     ("7718", 42.75, 43.07),  # But no,
     ("7718", 47.07, 49.39),  # it's still the exact same as when I had 12 leads.
     ("7718", 76.26, 76.90),  # So then I went to Australia,   (trial: Part 2 tease straight after)
     ("7718", 102.57, 103.21)] # Part two coming.
START = {}
E, W = {}, {}
for c in ("7717", "7718"):
    wf = wave.open(f"t{c}/audio16k.wav"); a = np.frombuffer(wf.readframes(wf.getnframes()), np.int16).astype(np.float32) / 32768
    hop = 160; n = len(a) // hop
    e = np.array([20 * np.log10(np.sqrt(np.mean(a[i * hop:(i + 1) * hop] ** 2)) + 1e-9) for i in range(n)])
    E[c] = (e, np.percentile(e, 30) + 10); W[c] = [t for _, t in json.load(open(f"t{c}/words.json"))]
def speech_end(c, t):
    e, thr = E[c]; i = int((t + 0.12) * 100); quiet = 0
    while i < len(e):
        quiet = quiet + 1 if e[i] < thr else 0
        if quiet >= 10: return (i - 9) / 100
        i += 1
    return t + 0.5
out = []
for c, a, b in P:
    s = START.get((c, a), a - PRE); en = speech_end(c, b) + POST
    nxt = [t for t in W[c] if t > b + 0.01]
    if nxt and en > nxt[0] - CLAMP: en = nxt[0] - CLAMP
    fa, fb = int(round(s * F)), min(int(round(en * F)), {"7717": 4003, "7718": 3185}[c]); out.append([c, fa, fb])
    print(f"{c} {s:7.2f}-{en:7.2f} ({en - s:4.2f}s)")
json.dump({"EDL": out}, open("edl.json", "w"))
print("total", sum(b - a for _, a, b in out) / F, "s")

# ---- merge overlapping/contiguous pieces, then squeeze internal pauses > 0.45s down to ~0.24s ----
m = []
for c, a, b in out:
    if m and m[-1][0] == c and a <= m[-1][2] + 2: m[-1][2] = max(m[-1][2], b)
    else: m.append([c, a, b])
fin = []
for c, fa, fb in m:
    e, thr = E[c]; cur = fa; i = fa * 100 // F + 15
    while i < min(fb * 100 // F - 15, len(e) - 1):
        if e[i] < thr:
            j = i
            while j < len(e) - 1 and e[j] < thr: j += 1
            if (j - i) >= SQ_MIN and j < fb * 100 // F - 10:
                ws = [t for t in W[c] if i / 100 < t < j / 100 + 0.12]
                end_t = min([j / 100 - SQ_KEEP] + [t - 0.12 for t in ws])
                cut_a = int(round((i / 100 + SQ_KEEP) * F)); cut_b = int(round(end_t * F))
                if cut_b - cut_a >= 3: fin.append([c, cur, cut_a]); cur = cut_b; print(f"  squeeze {c} {cut_a/F:.2f}-{cut_b/F:.2f}")
            i = j
        else: i += 1
    fin.append([c, cur, fb])
# ---- remove "fucking" (7717 13.333-13.567) ----
CUTOUT = [("7717", 400, 407)]
res = []
for c, a, b in fin:
    for cc, x, y in CUTOUT:
        if c == cc and a < x and y < b: res.append([c, a, x]); a = y; print("  cutout", c, x, y)
    res.append([c, a, b])
fin = res
json.dump({"EDL": fin}, open("edl.json", "w"))
# ---- beep "fuck" (7717 30.50-30.74) mapped to cut time ----
t = 0; bp = None
for c, a, b in fin:
    if c == "7717" and a / F <= 30.50 and 30.74 <= b / F: bp = [t + 30.50 - a / F, t + 30.74 - a / F]
    t += (b - a) / F
json.dump(bp, open("beep.json", "w")); print("BEEP", bp)
print("pieces", len(fin), "total", sum(b - a for _, a, b in fin) / F, "s")
