import sys, json, subprocess, numpy as np
sys.path.insert(0, sys.argv[1]); import wmdetect as wd
src = sys.argv[2]; edl = json.load(open(sys.argv[3]))
y = np.fromfile("y_103.raw", np.uint16).reshape(1920, 1080); wd.set_template(y, 966, 504)
W, H = 1080, 1920
for name, a, b in edl["SHOTS"]:
    p = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{a}", "-i", src, "-t", f"{b - a:.3f}", "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "gray16le", "-"], capture_output=True).stdout
    n = len(p) // (W * H * 2); scores = []; locs = set()
    for i in range(n):
        f = np.frombuffer(p[i * W * H * 2:(i + 1) * W * H * 2], np.uint16).reshape(H, W)
        m, s, loc = wd.detect(f); scores.append(s)
        if loc: locs.add((loc[0] // 40 * 40, loc[1] // 40 * 40))
    sc = np.array(scores)
    print(f"{name} {a:7.2f}-{b:7.2f} n={n:3d} max={sc.max():.2f} min={sc.min():.2f} hits={int((sc>=0.55).sum())} locs={sorted(locs)}")
