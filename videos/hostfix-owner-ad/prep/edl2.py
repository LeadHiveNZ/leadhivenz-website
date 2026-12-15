"""v2 tighten: trim each v1 piece to real speech (energy), squeeze internal pauses >=0.25s to ~0.14s."""
import json, numpy as np, wave
F, LEAD, TAIL, SQ_MIN, KEEP = 30, 0.07, 0.10, 25, 0.07
E = {}
for c in ("7816", "7817"):
    wf = wave.open(f"t{c}/audio16k.wav"); a = np.frombuffer(wf.readframes(wf.getnframes()), np.int16).astype(np.float32) / 32768
    e = np.array([20 * np.log10(np.sqrt(np.mean(a[i * 160:(i + 1) * 160] ** 2)) + 1e-9) for i in range(len(a) // 160)])
    E[c] = (e, np.percentile(e, 30) + 6)
fin = []
for c, fa, fb in json.load(open("edl_v1.json"))["EDL"]:
    e, thr = E[c]; i0, i1 = int(fa / F * 100), min(int(fb / F * 100), len(e) - 1)
    sp = [k for k in range(i0, i1 - 2) if all(e[k:k + 3] >= thr)]
    s, en = max(i0, sp[0] - int(LEAD * 100)), min(i1, sp[-1] + 3 + int(TAIL * 100))
    cur = s; k = sp[0]
    while k < sp[-1]:
        if e[k] < thr:
            j = k
            while j < sp[-1] and e[j] < thr: j += 1
            if j - k >= SQ_MIN:
                fin.append([c, int(round(cur / 100 * F)), int(round((k / 100 + KEEP) * F))]); cur = int((j / 100 - KEEP) * 100)
                print(f"  squeeze {c} {k/100:.2f}-{j/100:.2f}")
            k = j
        else: k += 1
    fin.append([c, int(round(cur / 100 * F)), int(round(en / 100 * F))])
    print(f"{c} {fa/F:.2f}-{fb/F:.2f} -> {s/100:.2f}-{en/100:.2f}")
json.dump({"EDL": fin}, open("edl.json", "w"))
print("pieces", len(fin), "total", sum(b - a for _, a, b in fin) / F, "s")
