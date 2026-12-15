"""Story-time EDL: best take of each line from 7717 + 7718. Cuts only at sentence/phrase ends.
Each piece = (clip, first-word start, last-word start); end found from the audio energy after the last word."""
import json, numpy as np, wave
PRE, POST, F = 0.05, 0.06, 30
CLAMP, SQ_MIN, SQ_KEEP = 0.10, 30, 0.06   # tighter: pauses >=0.30s squeezed to ~0.12s
P = [("7816", 0.96, 5.12),    # Queenstown and Wanaka property managers, HostFix is now live to sign up.
     ("7816", 57.97, 63.09),   # Everyone in Queenstown and Wanaka knows how busy these tradesmen are, and ringing around eight or nine different plumbers
     ("7816", 71.88, 74.52),   # that you don't know is time-consuming and unreliable.
     ("7816", 24.00, 29.20),   # We have over 90 fixed-price jobs on the app, and they can be booked within 15 minutes.
     ("7816", 48.29, 56.13),   # You might be someone that hardly has any maintenance, but the one time you do ... How good would that be?
     ("7816", 13.44, 17.20),   # We're just waiting for our final tradesman to get their Ministry of Justice records checked.
     ("7816", 20.48, 22.56),   # And the first jobs are just moments away.
     ("7817", 2.56, 4.24)]     # We can't wait to see you on here.
START = {}
E, W = {}, {}
for c in ("7816", "7817"):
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
    fa, fb = int(round(s * F)), min(int(round(en * F)), {"7816": 2408, "7817": 175}[c]); out.append([c, fa, fb])
    print(f"{c} {s:7.2f}-{en:7.2f} ({en - s:4.2f}s)")
json.dump({"EDL": out}, open("edl.json", "w"))
print("total", sum(b - a for _, a, b in out) / F, "s")

# ---- merge overlapping/contiguous pieces, then squeeze internal pauses > 0.45s down to ~0.24s ----
m = []
for c, a, b in out:
    if m and m[-1][0] == c and m[-1][1] < a <= m[-1][2] + 2: m[-1][2] = max(m[-1][2], b)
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
