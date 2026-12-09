"""Roofers ad: build a tight jump-cut EDL from chosen phrase takes (in script order). Within each phrase,
pauses between words are removed (ASR gaps + energy, fricative tails kept); everything snaps to 1/30 s frames."""
import json, subprocess, numpy as np
src = "src/roof.mov"; F = 30
raw = subprocess.run(["ffmpeg","-v","error","-i",src,"-ac","1","-ar","16000","-f","f32le","-"], capture_output=True).stdout
x = np.frombuffer(raw, np.float32); HOP, WIN = 160, 480
db = np.array([20*np.log10(np.sqrt(np.mean(x[i:i+WIN]**2))+1e-9) for i in range(0, len(x)-WIN, HOP)])
rawh = subprocess.run(["ffmpeg","-v","error","-i",src,"-af","highpass=f=3500,highpass=f=3500","-ac","1","-ar","16000","-f","f32le","-"], capture_output=True).stdout
xh = np.frombuffer(rawh, np.float32)
hf = np.array([20*np.log10(np.sqrt(np.mean(xh[i:i+320]**2))+1e-9) for i in range(0, len(xh)-320, HOP)])
HF_FLOOR = float(np.percentile(hf, 10))
print('hf floor', round(HF_FLOOR, 1))
def E(t): return db[int(t*100)]
def HF(t): return hf[int(t*100)]
W = json.load(open("words.json"))
TH, THE, PRE, POST, GAP = -45, -51, 0.04, 0.08, 0.45
HFT = -63  # room hiss in the HF band sits at -68..-80 here
def tail(t, wd):
    if not (wd[-1:] in set("stxzfkpc") or wd.endswith("ce")): return t
    lim = t + 0.25
    while t < lim and max(HF(t + k*0.01) for k in range(16)) > HFT: t += 0.01
    return t
def head(t):   # only reach back for a real fricative onset (s/f/sh are ~-45 in the HF band; breaths sit lower)
    lim = t - 0.12
    while t > lim and HF(t - 0.02) > -55: t -= 0.01
    return t
def speech_end(a, b):   # first point after word start a where energy stays low (bounded by b)
    t = a + 0.10
    while t < b and not (all(E(t + k*0.01) < -53 for k in range(10)) or all(E(t + k*0.01) < -49 for k in range(30))): t += 0.01
    return min(t, b)
def onset_free(b, lo):   # energy onset near word start b, may land after b (ASR starts can be early or late)
    t = b - 0.05
    while E(t) < TH and t < b + 0.4: t += 0.01
    while E(t - 0.01) >= TH and t > lo + 0.05: t -= 0.01
    return t
def onset(b, lo):
    t = b + 0.10
    if E(t) < TH:
        while E(t) < TH and t < b + 0.4: t += 0.01
    while E(t - 0.01) >= TH and t > lo + 0.05: t -= 0.01
    return min(t, b)
# phrases: (label, first word start, last word start, hard end bound = next word start or a little after)
P = [("hook", 14.24, 17.68, 18.90), ("meta", 18.96, 21.36, 21.95), ("paid", 25.27, 27.59, 30.40),
     ("same", 31.59, 39.03, 39.80), ("table", 42.41, 45.29, 47.80),
     ("joe", 52.33, 53.53, 54.85), ("cost", 59.93, 62.89, 65.60), ("cta", 69.20, 73.28, 75.10)]
segs = []
for lab, a, last, bound in P:
    ws = [w for w in W if a - 0.01 <= w[1] <= last + 0.01]
    prev = [w[1] for w in W if w[1] < a - 0.01]
    lo = max(prev[-1] + 0.15, a - 0.6) if prev else a - 0.6
    s0 = max(head(onset_free(a, lo)) - PRE, lo)          # start right at the energy onset of the first word
    for i in range(len(ws) - 1):
        wa, wb = ws[i][1], ws[i + 1][1]
        if wb - wa < 0.5: continue
        te = speech_end(wa, wb - 0.08); to = onset(wb, te)
        if to - te < 0.22: continue
        span = [E(u) for u in np.arange(te + 0.02, to - 0.02, 0.01)]
        if not span or max(span) > -48 or np.mean(span) > -54: continue     # only cut genuinely silent stretches
        segs.append([lab, s0, tail(te, ws[i][0].rstrip('.,?!').lower()) + POST]); s0 = head(to) - PRE
    t = bound - 0.04                                  # last moment above the speech threshold before the bound
    while t > last - 0.2 and E(t) < TH: t -= 0.01
    te = t + 0.03
    segs.append([lab, s0, min(tail(te, ws[-1][0].rstrip('.,?!').lower()) + POST, bound - 0.02)])
edl = []
for lab, a, b in segs:
    fa, fb = int(np.floor(a * F)), int(np.ceil(b * F))
    if edl and edl[-1][0] == lab and (fa - edl[-1][2] < 6 or fb - fa < 12): edl[-1][2] = max(edl[-1][2], fb)   # no slivers
    else: edl.append([lab, fa, fb])
m = []
for p in edl:
    if m and m[-1][0] == p[0] and (p[2] - p[1] < 12 or m[-1][2] - m[-1][1] < 12): m[-1][2] = p[2]
    else: m.append(p)
edl = m
json.dump({"EDL": edl}, open("edl.json", "w"))
tot = 0
for lab, a, b in edl: tot += b - a; print(f"{lab:6s} {a/F:7.2f}-{b/F:7.2f} ({(b-a)/F:.2f})")
print("total", round(tot / F, 2), "s, pieces", len(edl))
