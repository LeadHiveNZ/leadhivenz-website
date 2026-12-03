"""Find the Instagram watermark (logo + @handle) in raw Y frames. Returns a mask or None."""
import numpy as np, cv2
TPL = None
def tophat(y16):
    y8 = np.clip(y16.astype(np.float32) / 256, 0, 255).astype(np.uint8)
    return cv2.morphologyEx(y8, cv2.MORPH_TOPHAT, np.ones((15, 15), np.uint8))
def set_template(y16, cx, cy, r=34):
    global TPL
    th = tophat(y16); TPL = th[cy - r:cy + r, cx - r:cx + r].copy()
    return TPL
def detect(y16, thr=0.55):
    th = tophat(y16)
    res = cv2.matchTemplate(th, TPL, cv2.TM_CCOEFF_NORMED)
    _, mx, _, loc = cv2.minMaxLoc(res)
    if mx < thr: return None, mx, None
    h, w = TPL.shape; x0, y0 = loc
    cx, cy = x0 + w // 2, y0 + h // 2
    H, W = th.shape
    mask = np.zeros((H, W), np.uint8)
    # icon: fill its bounding square (the glyph is a rounded square)
    ic = th[y0:y0 + h, x0:x0 + w] > 45
    ys, xs = np.where(ic)
    if len(xs): cv2.rectangle(mask, (x0 + xs.min() - 4, y0 + ys.min() - 4), (x0 + xs.max() + 4, y0 + ys.max() + 4), 1, -1)
    # handle text: bright thin strokes in a band just under the icon
    ty0, ty1 = y0 + h - 2, min(H, y0 + h + 70); tx0, tx1 = max(0, cx - 280), min(W, cx + 280)
    band = (th[ty0:ty1, tx0:tx1] > 55).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(band)
    for i in range(1, n):
        x, y, bw, bh, a = st[i]
        if 3 <= bh <= 40 and a >= 4:
            mask[ty0 + y:ty0 + y + bh, tx0 + x:tx0 + x + bw] = 1
    mask = cv2.dilate(mask, np.ones((7, 7), np.uint8))
    return mask, mx, (cx, cy)
