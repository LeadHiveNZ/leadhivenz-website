"""Temporal fill for panning shots: pixels hidden under the watermark in frame i are taken from neighbouring frames
(aligned by phase correlation), where the camera move has revealed them. Anything still uncovered falls back to Telea."""
import numpy as np, cv2
def shift_of(a, b, mask):
    w = (1 - mask).astype(np.float32)
    A = cv2.resize(a.astype(np.float32) * w, None, fx=0.5, fy=0.5); B = cv2.resize(b.astype(np.float32) * w, None, fx=0.5, fy=0.5)
    (dx, dy), resp = cv2.phaseCorrelate(A, B, cv2.createHanningWindow(A.shape[::-1], cv2.CV_32F))
    return 2 * dx, 2 * dy, resp
def fill_planes(frames, i, mask_y, mask_c, H, W, offsets=(2, -2, 4, -4, 6, -6, 9, -9, 12, -12, 16, -16)):
    ys = W * H; cw, ch = W // 2, H // 2; cs = cw * ch
    def planes(f): return f[:ys].reshape(H, W), f[ys:ys + cs].reshape(ch, cw), f[ys + cs:].reshape(ch, cw)
    Y, U, V = planes(frames[i])
    todo = mask_y.astype(bool).copy(); todoc = mask_c.astype(bool).copy()
    outY = Y.astype(np.float32); outU = U.astype(np.float32); outV = V.astype(np.float32)
    for d in offsets:
        j = i + d
        if j < 0 or j >= len(frames) or not todo.any(): continue
        Yj, Uj, Vj = planes(frames[j])
        dx, dy, r = shift_of(Y, Yj, mask_y)
        if r < 0.15 or (abs(dx) < 3 and abs(dy) < 3): continue
        M = np.float32([[1, 0, -dx], [0, 1, -dy]]); Mc = np.float32([[1, 0, -dx / 2], [0, 1, -dy / 2]])
        wY = cv2.warpAffine(Yj.astype(np.float32), M, (W, H), flags=cv2.INTER_LINEAR, borderValue=-1)
        wm = cv2.warpAffine(mask_y.astype(np.float32), M, (W, H), flags=cv2.INTER_NEAREST, borderValue=1) > 0
        ok = todo & ~wm & (wY >= 0)
        outY[ok] = wY[ok]; todo &= ~ok
        wU = cv2.warpAffine(Uj.astype(np.float32), Mc, (cw, ch), borderValue=-1); wV = cv2.warpAffine(Vj.astype(np.float32), Mc, (cw, ch), borderValue=-1)
        wmc = cv2.warpAffine(mask_c.astype(np.float32), Mc, (cw, ch), flags=cv2.INTER_NEAREST, borderValue=1) > 0
        okc = todoc & ~wmc & (wU >= 0)
        outU[okc] = wU[okc]; outV[okc] = wV[okc]; todoc &= ~okc
    Y[:] = np.clip(np.rint(outY), 0, 1023).astype(np.uint16); U[:] = np.clip(np.rint(outU), 0, 1023).astype(np.uint16); V[:] = np.clip(np.rint(outV), 0, 1023).astype(np.uint16)
    if todo.any(): Y[:] = cv2.inpaint(Y, todo.astype(np.uint8), 7, cv2.INPAINT_TELEA)
    if todoc.any():
        U[:] = cv2.inpaint(U, todoc.astype(np.uint8), 4, cv2.INPAINT_TELEA); V[:] = cv2.inpaint(V, todoc.astype(np.uint8), 4, cv2.INPAINT_TELEA)
    return 1 - todo.sum() / max(1, mask_y.sum())
