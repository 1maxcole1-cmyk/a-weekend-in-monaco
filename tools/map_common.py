import json,math,numpy as np,cv2,collections as C
from scipy import ndimage as ni
R='raw/'
LON0,LAT0=7.4240,43.7350; KX=111320*math.cos(math.radians(LAT0)); KZ=111132
P=lambda q:((float(q[0])-LON0)*KX,-(q[1]-LAT0)*KZ)
ov=json.load(open(R+'ov.json')); om=json.load(open(R+'osm-monaco.json'))
X0,Z0,W=-768,-868,1536  # play raster, 1 m
dem=np.load(R+'dem.npy'); N14=2**14; tx0,ty0=8527,5971
def demS(x,z):
    lon=LON0+np.asarray(x)/KX; lat=LAT0-np.asarray(z)/KZ
    u=((lon+180)/360*N14-tx0)*256-.5; r=np.radians(lat); v=((1-np.log(np.tan(r)+1/np.cos(r))/np.pi)/2*N14-ty0)*256-.5
    return ni.map_coordinates(dem,[v,u],order=1,mode='nearest')
def poly(e):
    out=[]
    if e.get('g') and e['k']=='w': out.append((e['g'],[]))
    if e.get('m'):
        outs=[m[1] for m in e['m'] if m[0]=='outer']; ins=[m[1] for m in e['m'] if m[0]=='inner']
        def join(L):
            L=[l[:] for l in L];R2=[]
            while L:
                a=L.pop(0);ch=True
                while a[0]!=a[-1] and ch:
                    ch=False
                    for i,b in enumerate(L):
                        if b[0]==a[-1]: a+=b[1:];L.pop(i);ch=True;break
                        if b[-1]==a[-1]: a+=b[::-1][1:];L.pop(i);ch=True;break
                R2.append(a)
            return R2
        I=join(ins)
        for o in join(outs): out.append((o,I))
    return [([P(q) for q in o],[[P(q) for q in h] for h in I]) for o,I in out]
def ras(polys,lines=(),S=1536,x0=X0,z0=Z0,px=1.0):
    im=np.zeros((S,S),np.uint8)
    f=lambda L:np.round((np.array(L)-[x0,z0])/px*16).astype(np.int32)
    for o,I in polys:
        t=np.zeros_like(im) if I else im
        cv2.fillPoly(t,[f(o)],1,shift=4)
        if I:
            for h in I: cv2.fillPoly(t,[f(h)],0,shift=4)
            im|=t
    for L,w in lines: cv2.polylines(im,[f(L)],False,1,max(1,int(round(w/px))),shift=4)
    return im
sdf=lambda m,s=6:np.clip(ni.gaussian_filter(np.where(m,cv2.distanceTransform(m,cv2.DIST_L2,5)-.5,-(cv2.distanceTransform(1-m,cv2.DIST_L2,5)-.5)).astype(np.float32),.6)/s,-1,1)
