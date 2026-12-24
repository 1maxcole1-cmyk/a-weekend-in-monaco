# joins the named streets of the Monaco circuit into one closed lap
exec(open('tools/map_common.py').read())
import heapq
T=lambda e:e.get('t') or {}
NAMES=("Avenue d'Ostende","Avenue de Monte-Carlo","Place du Casino","Avenue des Spélugues","Boulevard Louis II","Quai des États-Unis","Avenue Princesse Grace","Quai Antoine 1er","Boulevard Albert 1er","Circuit de Monaco","Rond-Point du Portier","Avenue John F. Kennedy")
key=lambda p:(round(p[0]*2),round(p[1]*2)); adj={}; pos={}
for e in ov:
    t=T(e); h=t.get('highway')
    if not e.get('g') or e['k']!='w' or h not in('raceway','primary','secondary','tertiary','residential','service','unclassified','primary_link','pedestrian','living_street'): continue
    n=t.get('name') or ''
    if n in('Voie des stands','Sortie des stands'): continue
    if t.get('tunnel')=='yes' and n not in('Boulevard Louis II',): continue
    c=1 if n in NAMES else 3
    if h=='pedestrian': c=9
    g=[P(q) for q in e['g']]
    for a,b in zip(g,g[1:]):
        k,l=key(a),key(b); d=math.dist(a,b)*c; pos[k]=a;pos[l]=b; adj.setdefault(k,[]).append((l,d)); adj.setdefault(l,[]).append((k,d))
ks=list(pos); arr=np.array([pos[k] for k in ks])
def near(p): return ks[int(np.argmin(np.hypot(arr[:,0]-p[0],arr[:,1]-p[1])))]
def path(a,b):
    a,b=near(a),near(b); D={a:0};Pv={};h=[(0,a)]
    while h:
        d,k=heapq.heappop(h)
        if k==b: break
        if d>D[k]: continue
        for l,w in adj[k]:
            if d+w<D.get(l,1e18): D[l]=d+w;Pv[l]=k;heapq.heappush(h,(d+w,l))
    o=[b]
    while o[-1]!=a: o.append(Pv[o[-1]])
    return [pos[k] for k in o[::-1]]
WP=[(-210,64),(-223,-39),(-215,-150),(-208,-173),(-151,-225),(-69,-240),(1,-261),(95,-281),(195,-320),(233,-324),(303,-367),(298,-442),(275,-465),(259,-484),(255,-499),(265,-524),(283,-548),(302,-574),(373,-669),(387,-679),(430,-607),(461,-594),(428,-636),(445,-661),(510,-655),(509,-596),(457,-430),(325,-311),(266,-281),(146,-252),(116,-235),(55,-226),(-2,-218),(-78,-207),(-179,-64),(-142,-1),(-128,76),(-44,258),(-82,291),(-127,280),(-147,238),(-171,199),(-196,122),(-210,64)]
L=[]
for a,b in zip(WP,WP[1:]):
    # Portier passes under a flyover, which the walk above skips, so that corner is spelled out
    s=[(445,-661),(462,-668),(473,-672.2),(484,-675.4),(494,-676.6),(502,-675.6),(507.5,-672),(510,-665),(510,-655)] if a==(445,-661) else path(a,b); L+=s if not L else s[1:]
L=[p for i,p in enumerate(L) if i==0 or math.dist(p,L[i-1])>.4]
if math.dist(L[0],L[-1])<1: L.pop()
# resample every 3 m and round the joins off
def res(L,st):
    q=np.array(L+[L[0]]);s=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))];n=int(s[-1]/st);u=np.arange(n)*s[-1]/n
    return np.column_stack([np.interp(u,s,q[:,0]),np.interp(u,s,q[:,1])]),s[-1]
R,ln=res(L,2.5); R=np.column_stack([ni.gaussian_filter1d(R[:,k],2.2,mode='wrap') for k in(0,1)]); R,ln=res(R.tolist(),3.0)
print('lap',round(ln),'m, points',len(R))
json.dump([[round(float(v),2) for v in p] for p in R],open('raw/lap.json','w'))
if __name__=='__main__':
    im=cv2.imread('raw/bake.png'); f=lambda p:(int((p[0]-X0)),int((p[1]-Z0)))
    cv2.polylines(im,[np.int32((R-[X0,Z0])*16)],True,(0,0,255),4,cv2.LINE_AA,4)
    for i in range(0,len(R),40): cv2.putText(im,str(i),f(R[i]),0,.55,(200,0,120),2)
    cv2.imwrite('/tmp/circ.png',im[150:1250,480:1360])
