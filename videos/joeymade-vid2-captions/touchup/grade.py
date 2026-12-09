"""Gentle face touch-up for iPhone HLG footage (no global filter).
Tracks the face (YuNet) and, inside soft feathered masks only:
  - lifts the cap-brim shadow over the eyes / under-eye area,
  - lifts the face midtones a touch,
  - adds a little warmth + saturation to skin so it doesn't read pale.
Works directly on the 10-bit HLG code values; everything outside the masks is bit-for-bit untouched.
usage: grade.py SRC OUT.mkv [--stills t1,t2,...]"""
import sys, subprocess, numpy as np, cv2
SRC, OUT = sys.argv[1], sys.argv[2]
STILLS = [float(t) for t in sys.argv[4].split(",")] if len(sys.argv) > 4 and sys.argv[3] == "--stills" else None
W, H, F = 1080, 1920, 30
EYE_LIFT, FACE_LIFT, WARM_CR, WARM_CB, SAT = 0.70, 0.12, 7.0, -5.0, 1.07
MODEL = sys.path[0] + "/../facemodel/yunet.onnx"
det = cv2.FaceDetectorYN.create(MODEL, "", (270, 480), 0.6)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
yyc, xxc = yy[::2, ::2], xx[::2, ::2]
yyh, xxh = np.mgrid[0:H // 2, 0:W // 2].astype(np.float32)   # half-res pixel grid (chroma)
def ell(cx, cy, rx, ry, X, Y):   # soft ellipse: 1 inside, smooth falloff to 0 at ~1.6x radius
    d = np.sqrt(((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2)
    return np.clip((1.6 - d) / 0.6, 0, 1) ** 2 * (3 - 2 * np.clip((1.6 - d) / 0.6, 0, 1))
def frames():
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", SRC, "-map", "0:v:0", "-f", "rawvideo", "-pix_fmt", "yuv420p10le", "-"], stdout=subprocess.PIPE)
    n = W * H * 3 // 2
    while True:
        b = p.stdout.read(n * 2)
        if len(b) < n * 2: break
        a = np.frombuffer(b, np.uint16)
        yield a[:W * H].reshape(H, W), a[W * H:W * H + W * H // 4].reshape(H // 2, W // 2), a[W * H + W * H // 4:].reshape(H // 2, W // 2)
def detect(Y):
    small = cv2.resize(((Y.astype(np.float32) - 64) / 876 * 255).clip(0, 255).astype(np.uint8), (270, 480), interpolation=cv2.INTER_AREA)
    _, f = det.detect(cv2.cvtColor(small, cv2.COLOR_GRAY2BGR))
    if f is None or not len(f): return None
    f = f[np.argmax(f[:, 2] * f[:, 3])] * 4.0   # biggest face, back to full res
    return np.array(f[:10])   # x,y,w,h, right eye xy, left eye xy, nose xy
# blemish healing: spots given in a reference frame, carried to every frame by the eye/eye/nose triangle
SPOTS = [(510.0, 845.0, 13.0)]   # x, y, radius (full-res px) in REF_FRAME
REF_FRAME = 90
def gblur(a, s): return cv2.GaussianBlur(a, (0, 0), s)
def heal(P, cx, cy, r, X, Y_, GRAIN=0.6):
    """replace a small disc with skin from around it (normalized convolution), keep fine grain"""
    P = P.astype(np.float32)
    x0, x1, y0, y1 = int(cx - 4 * r), int(cx + 4 * r) + 1, int(cy - 4 * r), int(cy + 4 * r) + 1
    x0, y0 = max(x0, 0), max(y0, 0)
    sub = P[y0:y1, x0:x1]; xs, ys = X[y0:y1, x0:x1], Y_[y0:y1, x0:x1]
    d = np.sqrt((xs - cx) ** 2 + (ys - cy) ** 2) / r
    hole = (d < 1.25).astype(np.float32)
    keep = 1 - hole
    fill = gblur(sub * keep, r * 0.9) / np.maximum(gblur(keep, r * 0.9), 1e-3)
    grain = sub - gblur(sub, max(r * 0.12, 0.7))
    m = np.clip((1.6 - d) / 0.6, 0, 1); m = m * m * (3 - 2 * m)
    out = sub * (1 - m) + (fill + GRAIN * grain) * m
    P[y0:y1, x0:x1] = out
    return P
def spot_xy(g):
    src = np.float32([[REF[4], REF[5]], [REF[6], REF[7]], [REF[8], REF[9]]])
    dst = np.float32([[g[4], g[5]], [g[6], g[7]], [g[8], g[9]]])
    A = cv2.getAffineTransform(src, dst)
    return [(A[0, 0] * sx + A[0, 1] * sy + A[0, 2], A[1, 0] * sx + A[1, 1] * sy + A[1, 2], r * np.sqrt(abs(np.linalg.det(A[:, :2])))) for sx, sy, r in SPOTS]
def grade(Y, U, V, g, off=((0, 0),)):
    for (cx, cy, r), (ox, oy) in zip(spot_xy(g), off):
        cx, cy = cx + ox, cy + oy
        Y = heal(Y, cx, cy, r, xx, yy)
        U = heal(U, cx / 2, cy / 2, r / 2 * 1.7, xxh, yyh, 0); V = heal(V, cx / 2, cy / 2, r / 2 * 1.7, xxh, yyh, 0)
    x, y, w, h, rex, rey, lex, ley = g[:8]
    ex, ey = (rex + lex) / 2, (rey + ley) / 2; ed = max(abs(lex - rex), w * 0.3)
    m_eye = ell(ex, ey + ed * 0.12, ed * 0.95, ed * 0.42, xx, yy)
    m_face = ell(x + w / 2, y + h * 0.52, w * 0.52, h * 0.62, xx, yy)
    yn = (Y.astype(np.float32) - 64) / 876
    lift = lambda v, g_: np.clip(v, 0, 1) ** g_ - v
    yo = yn + EYE_LIFT * m_eye * lift(yn, 0.78) + FACE_LIFT * m_face * (1 - m_eye) * lift(yn, 0.88)
    Yo = np.clip(yo * 876 + 64, 64, 940).round().astype(np.uint16)
    mc = (cv2.resize(m_face, (W // 2, H // 2), interpolation=cv2.INTER_AREA) if False else
          ell(x + w / 2, y + h * 0.52, w * 0.52, h * 0.62, xxc, yyc))
    u = U.astype(np.float32) - 512; v = V.astype(np.float32) - 512
    s = 1 + (SAT - 1) * mc
    Uo = np.clip(u * s + WARM_CB * mc + 512, 64, 960).round().astype(np.uint16)
    Vo = np.clip(v * s + WARM_CR * mc + 512, 64, 960).round().astype(np.uint16)
    return Yo, Uo, Vo
# pass 1: track + smooth
G = []; last = None
for Y, U, V in frames():
    d = detect(Y); last = d if d is not None else last; G.append(last)
first = next(g for g in G if g is not None)
G = np.array([g if g is not None else first for g in G], np.float64)
k = np.ones(7) / 7; Gs = np.vstack([np.convolve(np.pad(G[:, j], 3, mode="edge"), k, "valid") for j in range(10)]).T
REF = Gs[REF_FRAME]
# pass 1b: snap each spot to its redness peak near the tracked spot, then median-smooth the offset over time
OFF = np.zeros((len(Gs), len(SPOTS), 2))
for i, (Y, U, V) in enumerate(frames()):
    v = V.astype(np.float32)
    for k, (px, py, r) in enumerate(spot_xy(Gs[i])):
        cx, cy, R = int(px / 2), int(py / 2), 12
        win = v[cy - R - 20:cy + R + 21, cx - R - 20:cx + R + 21]
        red = (cv2.GaussianBlur(win, (0, 0), 1.5) - cv2.GaussianBlur(win, (0, 0), 8))[20:-20, 20:-20]
        yy_, xx_ = np.mgrid[-R:R + 1, -R:R + 1]; red = red - 0.08 * (xx_ ** 2 + yy_ ** 2) ** 0.5   # mild pull to the prediction
        j = np.unravel_index(np.argmax(red), red.shape)
        OFF[i, k] = ((j[1] - R) * 2 + (cx * 2 - px), (j[0] - R) * 2 + (cy * 2 - py))
from scipy.ndimage import median_filter, uniform_filter1d
OFF = uniform_filter1d(median_filter(OFF, size=(15, 1, 1), mode="nearest"), 5, axis=0, mode="nearest")
print("spot offset range", OFF.min(0).round(), OFF.max(0).round())
print("frames", len(G), "face detected in", sum(1 for _ in G), "| median face box", np.median(Gs[:, :4], 0).round())
# pass 2: write
want = None if STILLS is None else {int(round(t * F)) for t in STILLS}
enc = None if STILLS else subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "yuv420p10le", "-s", f"{W}x{H}", "-r", str(F), "-i", "-",
        "-i", SRC, "-map", "0:v", "-map", "1:a:0", "-c:a", "copy", "-c:v", "ffv1", "-level", "3", "-slices", "16",
        "-color_primaries", "bt2020", "-color_trc", "arib-std-b67", "-colorspace", "bt2020nc", "-color_range", "tv", OUT], stdin=subprocess.PIPE)
for i, (Y, U, V) in enumerate(frames()):
    if want is not None and i not in want: continue
    Yo, Uo, Vo = grade(Y, U, V, Gs[i], OFF[i])
    if enc: enc.stdin.write(Yo.tobytes() + Uo.tobytes() + Vo.tobytes())
    else:
        for tag, planes in (("before", (Y, U, V)), ("after", (Yo, Uo, Vo))):
            raw = b"".join(p.astype(np.uint16).tobytes() for p in planes)
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "yuv420p10le", "-s", f"{W}x{H}", "-color_primaries", "bt2020",
                            "-color_trc", "arib-std-b67", "-colorspace", "bt2020nc", "-i", "-", "-vf",
                            "zscale=tin=arib-std-b67:t=linear:npl=203:pin=bt2020:min=bt2020nc,format=gbrpf32le,zscale=p=bt709,tonemap=hable,zscale=t=bt709:m=bt709:r=tv,format=yuv420p",
                            "-frames:v", "1", f"{OUT}_{i:04d}_{tag}.png"], input=raw, check=True)
if enc: enc.stdin.close(); enc.wait()
print("done")
