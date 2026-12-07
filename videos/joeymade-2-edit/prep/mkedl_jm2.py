"""Joey Made 2: build a tight jump-cut EDL from chosen phrase takes (in script order). Within each phrase,
pauses between words are removed (ASR gaps + energy, fricative tails kept); everything snaps to 1/30 s frames."""
import json, subprocess, numpy as np
src = "src/jm2.mov"; F = 30
raw = subprocess.run(["ffmpeg","-v","error","-i",src,"-ac","1","-ar","16000","-f","f32le","-"], capture_output=True).stdout
x = np.frombuffer(raw, np.float32); HOP, WIN = 160, 480
db = np.array([20*np.log10(np.sqrt(np.mean(x[i:i+WIN]**2))+1e-9) for i in range(0, len(x)-WIN, HOP)])
rawh = subprocess.run(["ffmpeg","-v","error","-i",src,"-af","highpass=f=3500,highpass=f=3500","-ac","1","-ar","16000","-f","f32le","-"], capture_output=True).stdout
xh = np.frombuffer(rawh, np.float32)
hf = np.array([20*np.log10(np.sqrt(np.mean(xh[i:i+320]**2))+1e-9) for i in range(0, len(xh)-320, HOP)])
def E(t): return db[int(t*100)]
def HF(t): return hf[int(t*100)]
W = json.load(open("words.json"))
TH, THE, PRE, POST, GAP = -47, -53, 0.06, 0.10, 0.45
def tail(t, wd):
    if not (wd[-1:] in set("stxzfkpc") or wd.endswith("ce")): return t
    lim = t + 0.25
    while t < lim and max(HF(t + k*0.01) for k in range(16)) > -60: t += 0.01
    return t
def head(t):
    lim = t - 0.2
    while t > lim and HF(t - 0.02) > -60: t -= 0.01
    return t
def speech_end(a, b):   # first point after word start a where energy stays low (bounded by b)
    t = a + 0.10
    while t < b and not (all(E(t + k*0.01) < -55 for k in range(10)) or all(E(t + k*0.01) < -51 for k in range(30))): t += 0.01
    return min(t, b)
def onset(b, lo):
    t = b + 0.10
    if E(t) < TH:
        while E(t) < TH and t < b + 0.4: t += 0.01
    while E(t - 0.01) >= TH and t > lo + 0.05: t -= 0.01
    return min(t, b)
# phrases: (label, first word start, last word start, hard end bound = next word start or a little after)
P = [("hook1", 1.60, 4.32, 5.15), ("hook2", 11.44, 17.52, 18.75),
     ("win", 213.42, 217.49, 218.30), ("win2", 222.05, 223.17, 224.25),
     ("tui1", 224.29, 229.50, 230.50), ("tui2", 236.14, 238.38, 238.84),
     ("lh1", 244.89, 246.81, 247.50), ("lh2", 251.85, 253.85, 254.75), ("lh3", 265.32, 268.52, 269.65),
     ("hf1", 278.88, 282.72, 284.50),
     ("work", 18.96, 19.76, 20.9), ("ideas", 52.54, 66.22, 66.80),
     ("col1", 96.06, 101.66, 102.55), ("col2a", 106.14, 110.50, 111.25), ("col2b", 112.97, 114.02, 114.55),
     ("col3", 116.82, 120.90, 121.30), ("col4", 129.90, 133.50, 134.35),
     ("col5a", 165.89, 170.77, 171.50), ("col5b", 172.83, 179.07, 181.10), ("col6", 184.75, 186.43, 188.90),
     ("end2", 288.72, 296.89, 298.5)]
segs = []
for lab, a, last, bound in P:
    ws = [w for w in W if a - 0.01 <= w[1] <= last + 0.01]
    t = a - 0.25
    while E(t) < TH and t < a + 0.3: t += 0.01
    s0 = max(head(min(t, a)) - PRE, a - 0.16)        # never reach back into the previous word
    prev = [w[1] for w in W if w[1] < a - 0.01]
    if prev:
        lo, hi = max(prev[-1] + 0.12, a - 0.45), a + 0.02
        ts = np.arange(lo, hi, 0.01)
        if len(ts): s0 = max(s0, ts[int(np.argmin([E(u) for u in ts]))])
    s0 = {"win": 213.24, "col2b": 112.93}.get(lab, s0)
    for i in range(len(ws) - 1):
        wa, wb = ws[i][1], ws[i + 1][1]
        if wb - wa < 0.5: continue
        te = speech_end(wa, wb - 0.08); to = onset(wb, te)
        if to - te < 0.22: continue
        span = [E(u) for u in np.arange(te + 0.02, to - 0.02, 0.01)]
        if not span or max(span) > -50 or np.mean(span) > -56: continue     # only cut genuinely silent stretches
        segs.append([lab, s0, tail(te, ws[i][0].rstrip('.,?!').lower()) + POST]); s0 = head(to) - PRE
    te = speech_end(last, bound - 0.04)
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
