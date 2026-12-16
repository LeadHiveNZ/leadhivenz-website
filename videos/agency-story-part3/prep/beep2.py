"""Beep the two swears in the original Part 3 audio (44.1k stereo). Only these ranges change."""
import numpy as np, subprocess
sr = 44100
a = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", "src/p3.mov", "-vn", "-f", "f32le", "-ac", "2", "-ar", str(sr), "-"], capture_output=True).stdout, np.float32).reshape(-1, 2).copy()
for s, e in [(70.64, 71.15), (72.66, 73.18)]:   # "fucking" x2 (f onset -> before "sucks"/"worst")
    i, j = int(s * sr), int(e * sr); n = j - i; t = np.arange(n) / sr
    tone = 0.16 * np.sin(2 * np.pi * 1000 * t); r = int(0.005 * sr)
    env = np.ones(n); env[:r] = np.linspace(0, 1, r); env[-r:] = np.linspace(1, 0, r)
    a[i:j] = a[i:j] * (1 - env[:, None]) + (tone * env)[:, None]
    print("beeped", s, e)
a.astype(np.float32).tofile("aud_beep.f32")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(sr), "-ac", "2", "-i", "aud_beep.f32", "-c:a", "pcm_s24le", "aud_beep.wav"], check=True)
