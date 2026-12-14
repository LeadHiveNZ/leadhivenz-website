import json, numpy as np, subprocess
a = np.fromfile("cut_audio.f32", np.float32).reshape(-1, 2).copy(); sr = 48000
s, e = json.load(open("beep.json")); i, j = int(s * sr), int(e * sr); n = j - i
t = np.arange(n) / sr; tone = 0.16 * np.sin(2 * np.pi * 1000 * t); r = int(0.005 * sr)
env = np.ones(n); env[:r] = np.linspace(0, 1, r); env[-r:] = np.linspace(1, 0, r)
a[i:j] = a[i:j] * (1 - env[:, None]) + (tone * env)[:, None]
a.astype(np.float32).tofile("cut_audio.f32")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", "48000", "-ac", "2", "-i", "cut_audio.f32", "-c:a", "pcm_s24le", "cut_audio.wav"], check=True)
print("beeped", s, e)
