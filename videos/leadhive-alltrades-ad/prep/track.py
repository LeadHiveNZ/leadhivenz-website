import cv2, numpy as np, subprocess, json
src="/tmp/claude-0/-home-user-leadhivenz-website/91396a95-c0a8-5a43-8710-736a8e5bba7e/scratchpad/alltrades/src/alltrades.mov"
W,H=540,960; SC=2.0
raw=subprocess.run(["ffmpeg","-v","error","-i",src,"-vf",f"scale={W}:{H},format=gray","-f","rawvideo","-"],capture_output=True).stdout
F=np.frombuffer(raw,np.uint8).reshape(-1,H,W); print(len(F))
orb=cv2.ORB_create(3000); bf=cv2.BFMatcher(cv2.NORM_HAMMING)
def kd(img):
    return orb.detectAndCompute(cv2.equalizeHist(img),None)
REFS={"lp1":22.5,"lp2":25.2,"lp3":27.0,"nim":30.0,"gads":35.0}
RK={k:kd(F[int(round(t*30))]) for k,t in REFS.items()}
def match(k,img):
    kp,ds=kd(img); rk,rd=RK[k]
    if ds is None: return None,0
    m=bf.knnMatch(ds,rd,k=2); g=[a for a,b in (x for x in m if len(x)==2) if a.distance<0.75*b.distance]
    if len(g)<12: return None,len(g)
    p=np.float32([kp[a.queryIdx].pt for a in g]); q=np.float32([rk[a.trainIdx].pt for a in g])
    A,inl=cv2.estimateAffinePartial2D(p,q,method=cv2.RANSAC,ransacReprojThreshold=3.0)
    return A,int(inl.sum()) if inl is not None else 0
out={}
for f in range(int(21.0*30),int(39.5*30)):
    t=f/30; cands=["lp1","lp2","lp3"] if t<28.4 else (["nim"] if t<33.66 else ["gads"])
    best=None
    for k in cands:
        A,n=match(k,F[f])
        if A is not None and (best is None or n>best[2]): best=(k,A,n)
    if best:
        k,A,n=best; A=A.copy(); A[:,2]*=SC  # to full-res coords
        out[f]=dict(k=k,n=n,A=A.tolist())
    else: out[f]=None
json.dump(out,open("/tmp/claude-0/-home-user-leadhivenz-website/91396a95-c0a8-5a43-8710-736a8e5bba7e/scratchpad/atcut/track.json","w"))
prev=None
for f in sorted(out):
    o=out[f]; k=o["k"] if o else None
    if k!=prev or f%15==0:
        A=np.array(o["A"]) if o else None
        s=np.hypot(*A[0,:2]) if o else 0
        print(f"{f/30:6.2f} {k} n={o['n'] if o else 0} s={s:.3f} t=({A[0,2]:.0f},{A[1,2]:.0f})" if o else f"{f/30:6.2f} NONE")
    prev=k
