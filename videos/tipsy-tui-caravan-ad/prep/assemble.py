"""Assemble the Tipsy Tui cut from edl.json: frame-accurate shots straight from the HLG source (no colour work),
Instagram watermark inpainted wherever detected (two fixed positions, with +-4 frame hold for its cross-fades),
written losslessly (FFV1 10-bit) for the overlay composite. usage: tools src edl out.mkv"""
import sys, json, subprocess, numpy as np, cv2
sys.path.insert(0, sys.argv[1]); import wmdetect as wd, tempfill as tf
src, edlf, out = sys.argv[2], sys.argv[3], sys.argv[4]
E = json.load(open(edlf)); F = E["FPS"]
W, H = 1080, 1920; ys = W * H; cw, ch = W // 2, H // 2; cs = cw * ch; fs = (ys + 2 * cs) * 2
y103 = np.fromfile("y_103.raw", np.uint16).reshape(H, W); wd.set_template(y103, 966, 504)
TEMPORAL = {"N1", "N2", "F4", "H2"}
POS = {"A": (966, 504), "B": (112, 1103)}
MASK = {k: cv2.dilate(np.load(f"wm_mask_{k}.npy"), np.ones((5, 5), np.uint8)) for k in POS}
MASKC = {k: cv2.dilate((cv2.resize(m.astype(np.float32), (cw, ch), interpolation=cv2.INTER_AREA) > 0).astype(np.uint8), np.ones((3, 3), np.uint8)) for k, m in MASK.items()}
def local_scores(y16):
    th = wd.tophat(y16); out = {}
    for k, (cx, cy) in POS.items():
        r = 34 + 24
        win = th[max(0, cy - r):cy + r, max(0, cx - r):cx + r]      # crop AFTER the full-frame top-hat (no edge effects)
        out[k] = float(cv2.matchTemplate(win, wd.TPL, cv2.TM_CCOEFF_NORMED).max())
    return out
enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "yuv420p10le", "-s", f"{W}x{H}", "-r", str(F), "-i", "-",
                        "-c:v", "ffv1", "-level", "3", "-slices", "16", "-color_primaries", "bt2020", "-color_trc", "arib-std-b67", "-colorspace", "bt2020nc", "-color_range", "tv", out], stdin=subprocess.PIPE)
total = 0; log = []
for shot in E["SHOTS"]:
    name, a, b = shot[:3]; ssrc = shot[3] if len(shot) > 3 else src
    n = int(round((b - a) * F))
    # extra clips: phone rotation is applied on decode; the 4K clip is scaled to 1080x1920 (no colour change)
    vf = ["-vf", "scale=1080:1920:flags=lanczos"] if ssrc != src else []
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{a:.3f}", "-i", ssrc, "-frames:v", str(n), "-fps_mode", "passthrough"] + vf +
                          ["-f", "rawvideo", "-pix_fmt", "yuv420p10le", "-"], capture_output=True).stdout
    frames = [np.frombuffer(raw[i * fs:(i + 1) * fs], np.uint16).copy() for i in range(len(raw) // fs)]
    assert len(frames) == n, (name, len(frames), n)
    sc = [local_scores(f[:ys].reshape(H, W) * 64) for f in frames]   # 10-bit -> 16-bit scale the detector expects
    hit = {k: [d[k] >= 0.5 for d in sc] for k in POS}
    cleaned = 0; orig = [f.copy() for f in frames]; cov = []
    for i, f in enumerate(frames):
        for k in POS:
            if any(hit[k][max(0, i - 4):i + 5]) and name in TEMPORAL:
                tmp = list(orig); tmp[i] = f
                cov.append(tf.fill_planes(tmp, i, MASK[k], MASKC[k], H, W)); cleaned += 1
            elif any(hit[k][max(0, i - 4):i + 5]):
                Y = f[:ys].reshape(H, W); U = f[ys:ys + cs].reshape(ch, cw); V = f[ys + cs:].reshape(ch, cw)
                Y[:] = cv2.inpaint(Y, MASK[k], 7, cv2.INPAINT_TELEA)
                U[:] = cv2.inpaint(U, MASKC[k], 4, cv2.INPAINT_TELEA)
                V[:] = cv2.inpaint(V, MASKC[k], 4, cv2.INPAINT_TELEA)
                cleaned += 1
        enc.stdin.write(f.tobytes())
    if cov: print(f"   temporal fill coverage {np.mean(cov):.0%}")
    log.append((name, a, b, n, total, cleaned)); total += n
    print(f"{name} src {a:7.2f}-{b:7.2f} frames {n:3d} at out {total - n:4d}  watermark-cleaned frame-positions: {cleaned}", flush=True)
enc.stdin.close(); enc.wait()
json.dump({"shots": [dict(name=l[0], src_in=l[1], src_out=l[2], frames=l[3], out_frame=l[4]) for l in log], "total_frames": total}, open("cutmap.json", "w"), indent=1)
print("total frames", total, "=", total / F, "s")
