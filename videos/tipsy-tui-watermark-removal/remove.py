"""Remove the static Instagram watermark from frames A..B only. Every other pixel and every other frame is
passed through with its exact decoded 10-bit value; timing is the source's own (24fps for frames 0-53,
then 30fps from 2.25s); audio is stream-copied. usage: src mask.npy A B out"""
import subprocess, sys, numpy as np, cv2
src, maskf, A, B, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
W, H = 882, 1920; ys = W * H; cw, ch = W // 2, H // 2; cs = cw * ch; fs = (ys + 2 * cs) * 2
M = np.load(maskf).astype(np.uint8)
Mc = cv2.dilate(cv2.resize(M, (cw, ch), interpolation=cv2.INTER_AREA) .clip(0, 1).astype(np.uint8) | (cv2.resize(M, (cw, ch), interpolation=cv2.INTER_NEAREST)), np.ones((3, 3), np.uint8))
Mc = (cv2.resize(M.astype(np.float32), (cw, ch), interpolation=cv2.INTER_AREA) > 0).astype(np.uint8)
Mc = cv2.dilate(Mc, np.ones((3, 3), np.uint8))
dec = subprocess.Popen(["ffmpeg", "-v", "error", "-i", src, "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "yuv420p10le", "-"], stdout=subprocess.PIPE)
XP = "log-level=error:colorprim=bt2020:transfer=arib-std-b67:colormatrix=bt2020nc:range=limited"
common_in = ["-f", "rawvideo", "-pix_fmt", "yuv420p10le", "-s", f"{W}x{H}", "-r", "30", "-i", "-"]
vf = "settb=1/600,setpts='if(lt(N,54),N*25,1350+(N-54)*20)'"
def enc(passn, dst, extra):
    return subprocess.Popen(["ffmpeg", "-v", "error", "-y"] + common_in + extra + ["-vf", vf, "-fps_mode", "passthrough",
        "-c:v", "libx265", "-preset", "slow", "-b:v", "18500k", "-pix_fmt", "yuv420p10le", "-x265-params", f"{XP}:pass={passn}"] , stdin=subprocess.PIPE)
def vfill(P, Mk):
    """Fill masked pixels column by column, interpolating between the clean pixels just above and below each
    masked run (the background here is vertical timber slats), then feather 1px into Telea for a soft seam."""
    P = P.astype(np.float32); out = P.copy()
    cols = np.where(Mk.any(axis=0))[0]
    for x in cols:
        col = Mk[:, x]; y = 0; n = len(col)
        while y < n:
            if col[y]:
                y0 = y
                while y < n and col[y]: y += 1
                a = out[y0 - 2:y0, x].mean() if y0 >= 2 else out[y, x]
                b = out[y:y + 2, x].mean() if y + 2 <= n else a
                k = np.arange(1, y - y0 + 1) / (y - y0 + 1)
                out[y0:y, x] = a + (b - a) * k
            else:
                y += 1
    return out
frames = []
n = 0
while True:
    b = dec.stdout.read(fs)
    if len(b) < fs: break
    if A <= n <= B:
        a = np.frombuffer(b, np.uint16).copy()
        Y = a[:ys].reshape(H, W); U = a[ys:ys + cs].reshape(ch, cw); V = a[ys + cs:].reshape(ch, cw)
        for P, Mk in ((Y, M), (U, Mc), (V, Mc)):
            f = vfill(P, Mk)
            # light horizontal smoothing inside the fill only, to hide column-to-column steps
            sm = cv2.blur(f, (3, 1))
            P[Mk > 0] = np.clip(np.rint(sm[Mk > 0]), 0, 1023).astype(np.uint16)
        b = a.tobytes()
    frames.append(b); n += 1
dec.wait()
print("frames", n)
for p in (1, 2):
    extra = ["-i", src, "-map", "0:v", "-map", "1:a:0", "-c:a", "copy", "-tag:v", "hvc1", "-color_primaries", "bt2020", "-color_trc", "arib-std-b67",
             "-colorspace", "bt2020nc", "-color_range", "tv", "-video_track_timescale", "600", "-movflags", "+faststart", out] if p == 2 else ["-an", "-f", "null", "/dev/null"]
    e = subprocess.Popen(["ffmpeg", "-v", "error", "-y"] + common_in + (extra[:2] if p == 2 else []) + ["-vf", vf, "-fps_mode", "passthrough", "-enc_time_base", "1/600"]
        + (["-map", "0:v", "-map", "1:a:0", "-c:a", "copy"] if p == 2 else ["-an"])
        + ["-c:v", "libx265", "-preset", "slow", "-b:v", "18500k", "-pix_fmt", "yuv420p10le", "-x265-params", f"{XP}:pass={p}"]
        + (["-tag:v", "hvc1", "-color_primaries", "bt2020", "-color_trc", "arib-std-b67", "-colorspace", "bt2020nc", "-color_range", "tv", "-video_track_timescale", "600", "-movflags", "+faststart", out] if p == 2 else ["-f", "null", "/dev/null"]),
        stdin=subprocess.PIPE)
    for fr in frames: e.stdin.write(fr)
    e.stdin.close(); e.wait()
    print("pass", p, "rc", e.returncode)
