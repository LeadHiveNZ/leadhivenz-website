"""Stabilise each screen shot to its reference frame and add eased punch-in zooms.
Face segments pass through untouched (exact source pixels). Writes zoom.mkv (FFV1 10-bit HLG) + xform.json (ref->out per frame)."""
import json, subprocess, numpy as np, cv2, sys
S = "/tmp/claude-0/-home-user-leadhivenz-website/91396a95-c0a8-5a43-8710-736a8e5bba7e/scratchpad"
src = f"{S}/alltrades/src/alltrades.mov"; W, H, FPS = 1080, 1920, 30
TR = {int(k): v for k, v in json.load(open(f"{S}/atcut/track.json")).items()}
# segments: (key, first frame, end frame excl), keyframes (t, z, cx, cy, oy) in reference coords; ox = 540
SEG = [("lp1", 635, 736, [(21.17, 1.0, 540, 960, 960), (21.85, 1.55, 532, 1060, 820), (24.53, 1.6, 532, 1060, 820)]),
       ("lp2", 736, 788, [(24.53, 1.55, 532, 1060, 820), (26.27, 1.62, 532, 1060, 820)]),
       ("lp3", 788, 852, [(26.27, 1.55, 516, 1045, 820), (28.4, 1.62, 516, 1045, 820)]),
       ("nim", 852, 1010, [(28.4, 1.0, 540, 960, 960), (28.95, 1.35, 542, 1047, 820), (33.67, 1.42, 542, 1047, 820)]),
       ("gads", 1010, 1183, [(33.67, 1.0, 540, 960, 960), (34.3, 1.3, 607, 760, 760), (36.45, 1.3, 607, 760, 760), (37.1, 1.33, 565, 1228, 1000), (39.43, 1.4, 565, 1228, 1000)])]
def ease(u): return u * u * (3 - 2 * u)
def zparams(kf, t):
    if t <= kf[0][0]: return kf[0][1:]
    for a, b in zip(kf, kf[1:]):
        if t <= b[0]:
            u = ease((t - a[0]) / (b[0] - a[0])); return tuple(x + (y - x) * u for x, y in zip(a[1:], b[1:]))
    return kf[-1][1:]
def clampc(z, cx, cy, oy, ox=540):
    cx = min(max(cx, ox / z), W - (W - ox) / z); cy = min(max(cy, oy / z), H - (H - oy) / z); return cx, cy
# smoothed stabilisation per segment
STAB = {}
for key, f0, f1, kf in SEG:
    P = []
    for f in range(f0, f1):
        o = TR.get(f)
        if o and o["k"] == key and o["n"] >= 150:
            A = np.array(o["A"]); P.append([A[0, 0], A[1, 0], A[0, 2], A[1, 2]])
        else: P.append([np.nan] * 4); print("bad track", key, f, o and (o["k"], o["n"]))
    P = np.array(P)
    for j in range(4):  # interpolate gaps, then gaussian smooth (sigma 1.5 frames)
        v = P[:, j]; ok = ~np.isnan(v); v[~ok] = np.interp(np.flatnonzero(~ok), np.flatnonzero(ok), v[ok])
        g = cv2.getGaussianKernel(9, 1.5).ravel(); vp = np.pad(v, 4, mode="edge"); P[:, j] = np.convolve(vp, g, "valid")
    for i, f in enumerate(range(f0, f1)):
        a, b, tx, ty = P[i]; STAB[f] = (key, np.array([[a, -b, tx], [b, a, ty], [0, 0, 1]]), kf)
fs = W * H * 3
dec = subprocess.Popen(["ffmpeg", "-v", "error", "-i", src, "-f", "rawvideo", "-pix_fmt", "yuv420p10le", "-"], stdout=subprocess.PIPE)
enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "yuv420p10le", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                        "-c:v", "ffv1", "-level", "3", "-slices", "16", "-color_primaries", "bt2020", "-color_trc", "arib-std-b67",
                        "-colorspace", "bt2020nc", "-color_range", "tv", f"{S}/atcut/zoom.mkv"], stdin=subprocess.PIPE)
XF, worst, f = {}, 0.0, 0
ones = np.ones((H, W), np.uint8)
while True:
    raw = dec.stdout.read(fs)
    if len(raw) < fs: break
    if f in STAB:
        key, A, kf = STAB[f]; t = f / FPS
        z, cx, cy, oy = zparams(kf, t); cx, cy = clampc(z, cx, cy, oy)
        Z = np.array([[z, 0, 540 - z * cx], [0, z, oy - z * cy], [0, 0, 1]]); M = (Z @ A)[:2]
        XF[f] = [key, z, 540 - z * cx, oy - z * cy]
        y = np.frombuffer(raw, np.uint16, W * H).reshape(H, W)
        u = np.frombuffer(raw, np.uint16, W * H // 4, W * H * 2).reshape(H // 2, W // 2)
        v = np.frombuffer(raw, np.uint16, W * H // 4, W * H * 2 + W * H // 2).reshape(H // 2, W // 2)
        Mh = M.copy(); Mh[:, 2] /= 2; Mh[:, 2] += 0.25 * (Mh[0, 0] - 1) * 0  # chroma grid (centre-sited approx)
        yo = cv2.warpAffine(y, M, (W, H), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
        uo = cv2.warpAffine(u, Mh, (W // 2, H // 2), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        vo = cv2.warpAffine(v, Mh, (W // 2, H // 2), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        cov = cv2.warpAffine(ones, M, (W, H), flags=cv2.INTER_NEAREST, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
        miss = 1 - cov.mean(); worst = max(worst, miss)
        if miss > 0.002: print(f"frame {f} t={t:.2f} border {miss*100:.2f}%")
        raw = np.clip(yo, 64, 940).astype(np.uint16).tobytes() + np.clip(uo, 64, 960).astype(np.uint16).tobytes() + np.clip(vo, 64, 960).astype(np.uint16).tobytes()
    enc.stdin.write(raw); f += 1
enc.stdin.close(); enc.wait(); dec.wait()
json.dump(XF, open(f"{S}/atcut/xform.json", "w"))
print("frames", f, "worst border %.2f%%" % (worst * 100))
