"""Original feel-good acoustic-pop bed for The Tipsy Tui ad (fully synthesised here, so no licensing).
G major, 112 BPM, I-V-vi-IV. Arrangement follows the voiceover sections. Writes bed.wav (48 kHz stereo)."""
import numpy as np
from scipy.signal import lfilter, butter, sosfilt
SR = 48000; DUR = 41.0; N = int(SR * DUR)
BPM = 112; BEAT = 60 / BPM; BAR = 4 * BEAT
rng = np.random.default_rng(7)
L = np.zeros(N); R = np.zeros(N)
def add(sig, t0, gain=1.0, pan=0.0):
    i0 = int(t0 * SR)
    if i0 >= N: return
    sig = sig[:N - i0] * gain
    L[i0:i0 + len(sig)] += sig * np.sqrt(0.5 * (1 - pan)); R[i0:i0 + len(sig)] += sig * np.sqrt(0.5 * (1 + pan))
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def pluck(f, dur=1.6, bright=0.55, decay=0.996):
    """Additive plucked string: harmonics k with ~1/k^1.3 level, higher ones dying faster (warm, correct pitch)."""
    n = int(dur * SR); t = np.arange(n) / SR; y = np.zeros(n)
    base = 2.2 if decay < 0.997 else 1.2
    for k in range(1, 13):
        fk = f * k * (1 + 0.0004 * k * k)          # slight string inharmonicity
        if fk > 9000: break
        y += (1 / k ** 1.3) * np.sin(2 * np.pi * fk * t + rng.uniform(0, 6.28)) * np.exp(-t * base * (1 + 0.35 * k))
    y *= np.minimum(1, t / 0.003)
    return y / (np.abs(y).max() + 1e-9)
def tone(f, dur, harm=((1, 1), (2, 0.35), (3, 0.12)), dec=4.0, att=0.004):
    t = np.arange(int(dur * SR)) / SR
    s = sum(a * np.sin(2 * np.pi * f * k * t) for k, a in harm)
    return s * np.exp(-dec * t) * np.minimum(1, t / att)
def kick():
    t = np.arange(int(0.32 * SR)) / SR; f = 45 + 85 * np.exp(-t * 28)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 11)
def noise(dur, lo, hi, dec):
    n = int(dur * SR); x = rng.uniform(-1, 1, n)
    sos = butter(2, [lo, hi], btype="band", fs=SR, output="sos"); x = sosfilt(sos, x)
    t = np.arange(n) / SR; return x * np.exp(-dec * t) / (np.abs(x).max() + 1e-9)
def clap():
    s = noise(0.22, 900, 6000, 16)
    for d in (0.008, 0.017): s[int(d * SR):] += 0.6 * noise(0.22 - d, 900, 6000, 18)[:len(s) - int(d * SR)]
    return s
# chords (MIDI) for G, D, Em, C — guitar voicings
CH = [[43, 47, 50, 55, 59, 67], [50, 57, 62, 66], [40, 47, 52, 55, 59, 64], [48, 52, 55, 60, 64]]
ROOT = [31, 38, 28, 36]
# sections (seconds) from the voiceover
def sec(t):
    if t < 6.4: return "hook"
    if t < 16.1: return "build"
    if t < 21.7: return "fit"
    if t < 35.6: return "full"
    return "end"
STRUM = [(0, 1, 0.9), (1, -1, 0.5), (1.5, 1, 0.6), (2.5, -1, 0.5), (3, 1, 0.7), (3.5, -1, 0.45)]   # beat, dir, vel
bar = 0; t = 0.0
FINAL = 38.9                                  # last chord lands under "lock in your date"
while t < FINAL - 0.01:
    ci = bar % 4; s = sec(t)
    for b, d, v in STRUM:
        tt = t + b * BEAT
        if tt >= FINAL: break
        notes = CH[ci] if d > 0 else list(reversed(CH[ci]))[:4]
        for k, m in enumerate(notes):
            add(pluck(hz(m), 1.2 if s != "build" else 1.6), tt + k * 0.011, 0.16 * v, pan=-0.35 + 0.12 * k)
    # bass
    if s != "hook":
        for b in (0, 2, 3.5):
            add(tone(hz(ROOT[ci]), 0.5, ((1, 1), (2, 0.25)), dec=5.5, att=0.01), t + b * BEAT, 0.42)
    # drums
    for b in range(4):
        tt = t + b * BEAT
        if s in ("fit", "full", "end") or (s == "hook" and b in (0, 2)) or (s == "build" and b == 0):
            add(kick(), tt, 0.55 if s in ("fit", "full", "end") else 0.4)
        if s in ("fit", "full", "end") and b in (1, 3): add(clap(), tt, 0.28, pan=0.1)
        for e in ((0, 0.5) if s != "build" else (0.5,)):
            add(noise(0.06, 5000, 12000, 60), tt + e * BEAT, 0.10 if e else 0.06, pan=0.35)       # shaker
        if s == "full":
            for e in (0.25, 0.75): add(noise(0.04, 6000, 14000, 80), tt + e * BEAT, 0.05, pan=0.35)
    # glockenspiel hook in the full section: 2-bar motif
    if s in ("full",):
        MOT = [[79, 83, 86, 83], [81, 78, 74, 76], [83, 79, 76, 79], [76, 79, 84, 83]][ci]
        for k, m in enumerate(MOT):
            add(tone(hz(m), 1.2, ((1, 1), (2.76, 0.25), (5.4, 0.08)), dec=3.2, att=0.002), t + (k * 0.75 + (0.5 if k else 0)) * BEAT, 0.09, pan=0.25)
    t += BAR; bar += 1
# riser into the neon (20.7 -> 21.7) and a soft crash on it
n = int(1.0 * SR); x = rng.uniform(-1, 1, n); sos = butter(2, [800, 9000], btype="band", fs=SR, output="sos")
add(sosfilt(sos, x) * np.linspace(0, 1, n) ** 2, 20.7, 0.10)
add(noise(2.2, 3000, 16000, 1.6), 21.7, 0.18)
add(kick(), 21.7, 0.7)
# final chord: let it ring under the end card, then fade by 41.0
for k, m in enumerate(CH[0]): add(pluck(hz(m), 2.4, decay=0.998), FINAL + k * 0.02, 0.2, pan=-0.3 + 0.12 * k)
add(tone(hz(ROOT[0]), 2.2, ((1, 1), (2, 0.25)), dec=1.5, att=0.01), FINAL, 0.45)
add(noise(2.0, 3000, 16000, 1.8), FINAL, 0.12)
fade = np.ones(N); f0 = int(39.8 * SR); fade[f0:] = np.linspace(1, 0, N - f0) ** 1.5
L *= fade; R *= fade
mx = max(np.abs(L).max(), np.abs(R).max()); L /= mx / 0.8; R /= mx / 0.8
import wave
d = (np.stack([L, R], 1) * 32767).astype(np.int16)
w = wave.open("bed.wav", "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(d.tobytes()); w.close()
print("wrote bed.wav", DUR, "s")
