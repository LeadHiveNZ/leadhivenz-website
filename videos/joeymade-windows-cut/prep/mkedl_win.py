"""Windows tight cut: build a tight jump-cut EDL from chosen phrase takes (in script order). Within each phrase,
pauses between words are removed (ASR gaps + energy, fricative tails kept); everything snaps to 1/30 s frames."""
import json, subprocess, numpy as np
src = "src/windows.mov"; F = 30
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
TH, THE, PRE, POST, GAP = -48, -54, 0.04, 0.08, 0.45   # speech ~-34 dB, room ~-62 dB
HFT = -67  # room hiss in the HF band sits at -72..-85 here
def tail(t, wd):
    if not (wd[-1:] in set("stxzfkpc") or wd.endswith("ce")): return t
    lim = t + 0.25
    while t < lim and max(HF(t + k*0.01) for k in range(16)) > HFT: t += 0.01
    return t
def head(t):   # only reach back for a real fricative onset (s/f/sh are ~-45 in the HF band; breaths sit lower)
    lim = t - 0.12
    while t > lim and HF(t - 0.02) > -58: t -= 0.01
    return t
def speech_end(a, b):   # first point after word start a where energy stays low (bounded by b)
    t = a + 0.10
    while t < b and not (all(E(t + k*0.01) < -56 for k in range(10)) or all(E(t + k*0.01) < -52 for k in range(30))): t += 0.01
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
P = [("hook", 0.0, 3.92, 4.24), ("lady", 6.24, 8.56, 8.96), ("buy", 18.56, 21.95, 22.59),
     ("money", 24.75, 31.31, 31.79), ("grind", 34.51, 40.83, 41.30), ("hire", 46.18, 48.18, 48.50),
     ("expect", 54.06, 57.98, 58.46), ("mistake", 65.18, 66.54, 67.02), ("calls", 67.74, 70.70, 71.50),
     ("sick", 74.15, 80.79, 81.19), ("lesson", 84.31, 88.87, 90.70)]
START = {"buy": 18.50, "calls": 67.70, "grind": 34.34}   # starts that butt against the previous (dropped) word
segs = []
for lab, a, last, bound in P:
    ws = [w for w in W if a - 0.01 <= w[1] <= last + 0.01]
    prev = [w[1] for w in W if w[1] < a - 0.01]
    lo = max(prev[-1] + 0.15, a - 0.6) if prev else max(0.0, a - 0.6)
    s0 = START[lab] if lab in START else max(head(onset_free(a, lo)) - PRE, lo)          # start right at the energy onset of the first word
    for i in range(len(ws) - 1):
        wa, wb = ws[i][1], ws[i + 1][1]
        if wb - wa < 0.5: continue
        te = speech_end(max(wa - 0.1, ws[i - 1][1] + 0.1) if i else wa, wb - 0.08); to = onset_free(wb, te)
        if to - te < 0.22: continue
        span = [E(u) for u in np.arange(te + 0.02, to - 0.02, 0.01)]
        if not span or max(span) > -51 or np.mean(span) > -57: continue     # only cut genuinely silent stretches
        segs.append([lab, s0, tail(te, ws[i][0].rstrip('.,?!').lower()) + POST]); s0 = head(to) - PRE
    te = speech_end(max(last - 0.35, ws[-2][1] + 0.1), bound - 0.04)   # ASR word starts run late here; later noise ignored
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
json.dump({"EDL": edl, "EDL_FRAMES": [[a, b] for _, a, b in edl]}, open("edl.json", "w"))
tot = 0
for lab, a, b in edl: tot += b - a; print(f"{lab:6s} {a/F:7.2f}-{b/F:7.2f} ({(b-a)/F:.2f})")
print("total", round(tot / F, 2), "s, pieces", len(edl))
