"""Streaming version of assemble2 (frames piped one at a time, so long pieces fit in memory)."""
"""Cut the EDL pieces one at a time (frame-accurate seeks, so out-of-order pieces don't pile up in memory):
video -> lossless FFV1 10-bit HLG; audio -> the same ranges from the original, 4 ms edge fades only, PCM."""
import json, subprocess, numpy as np, sys
edlf = sys.argv[1]
E = json.load(open(edlf))["EDL"]; F = 30; W, H = 1080, 1920; fs = W * H * 3   # yuv420p10le = 1.5 * 2 bytes/px
enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "yuv420p10le", "-s", f"{W}x{H}", "-r", str(F), "-i", "-",
                        "-c:v", "ffv1", "-level", "3", "-slices", "16", "-color_primaries", "bt2020", "-color_trc", "arib-std-b67",
                        "-colorspace", "bt2020nc", "-color_range", "tv", "cut.mkv"], stdin=subprocess.PIPE)
aud = []
for c, a, b in E:
    src = f"src/{c}.mov"
    n = b - a
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-ss", f"{a / F:.6f}", "-i", src, "-frames:v", str(n), "-fps_mode", "passthrough",
                          "-f", "rawvideo", "-pix_fmt", "yuv420p10le", "-"], stdout=subprocess.PIPE)
    got = 0
    while True:
        buf = p.stdout.read(fs)
        if not buf: break
        assert len(buf) == fs; enc.stdin.write(buf); got += 1
    p.wait(); assert got == n, (c, a, b, got)
    pcm = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-vn", "-af", f"atrim=start={a / F:.6f}:end={b / F:.6f},asetpts=PTS-STARTPTS",
                                        "-f", "f32le", "-ac", "2", "-ar", "48000", "-"], capture_output=True).stdout, np.float32).reshape(-1, 2).copy()
    want = round(n / F * 48000); pcm = pcm[:want] if len(pcm) >= want else np.vstack([pcm, np.zeros((want - len(pcm), 2), np.float32)])
    f = int(0.004 * 48000); r = np.linspace(0, 1, f)[:, None]; pcm[:f] *= r; pcm[-f:] *= r[::-1]
    aud.append(pcm)
enc.stdin.close(); enc.wait()
a = np.vstack(aud); a.astype(np.float32).tofile("cut_audio.f32")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", "48000", "-ac", "2", "-i", "cut_audio.f32", "-c:a", "pcm_s24le", "cut_audio.wav"], check=True)
print("frames", sum(b - a for _, a, b in E), "audio s", len(a) / 48000)
