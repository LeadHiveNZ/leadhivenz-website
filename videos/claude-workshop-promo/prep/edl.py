"""Story-time EDL: best take of each line from 7717 + 7718. Cuts only at sentence/phrase ends.
Each piece = (clip, first-word start, last-word start); end found from the audio energy after the last word."""
import json, numpy as np, wave
PRE, POST, F = 0.05, 0.06, 30
CLAMP, SQ_MIN, SQ_KEEP = 0.10, 30, 0.06   # tighter: pauses >=0.30s squeezed to ~0.12s
P = [("7811", 7.30, 14.00),    # Tradies, this is your last chance to get the Claude AI workshop. I'm running at 5pm tomorrow, Wednesday the 16th of December.
     ("7811", 23.63, 35.95),   # We're going over tradie-specific stuff ... win 10% more of the jobs that you quote.
     ("7811", 39.70, 43.62),   # I see other people doing this for a thousand bucks and I'm doing it for a flat rate of $50.
     ("7811", 48.80, 52.18),   # After I'm spending money on these ads, I am not making a dollar off this.
     ("7811", 61.52, 66.24),   # And I'm even running a guarantee ... I give you the 50 bucks back.
     ("7811", 68.50, 69.92),   # You do not want to miss this one.
     ("7811", 92.67, 93.07)]   # See you tomorrow.
START = {}
E, W = {}, {}
for c in ("7811",):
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
    fa, fb = int(round(s * F)), min(int(round(en * F)), 2835); out.append([c, fa, fb])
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
json.dump({"EDL": fin}, open("edl.json", "w"))
print("pieces", len(fin), "total", sum(b - a for _, a, b in fin) / F, "s")
