import sys
exec(open('tools/map_common.py').read())
import gzip,random
T=lambda e:e.get('t') or {}
S=1536; box=lambda x,z,m=0:X0-m<x<X0+W+m and Z0-m<z<Z0+W+m
# ---- sea / land
def sea(S,x0,z0,px,seeds):
    im=np.zeros((S,S),np.uint8)
    for e in ov:
        if T(e).get('natural')=='coastline' and e.get('g'): cv2.polylines(im,[np.round((np.array([P(q) for q in e['g']])-[x0,z0])/px*16).astype(np.int32)],False,1,1,shift=4)
    out=im.copy()
    for x,z in seeds: cv2.floodFill(out,np.zeros((S+2,S+2),np.uint8),(int((x-x0)/px),int((z-z0)/px)),2)
    return (out==2).astype(np.uint8)
SEA=sea(S,X0,Z0,1,[(600,300),(100,0),(-330,632)])
piers=[];pierL=[]
for e in ov:
    t=T(e)
    if t.get('man_made')=='pier' or t.get('floating')=='yes':
        if e.get('g') and e['k']=='w':
            g=[P(q) for q in e['g']]
            if g[0]==g[-1]: piers.append((g,[]))
            else: pierL.append((g,2.6))
        elif e.get('m'): piers+=poly(e)
PIER=ras(piers,pierL)&SEA
LAND=((1-SEA)|PIER).astype(np.uint8)
_l=json.load(open(R+'lap.json')); LAPL=ras([],[([tuple(p) for p in _l]+[tuple(_l[0])],22)]); PIER&=(1-ras([],[([tuple(p) for p in _l]+[tuple(_l[0])],13)])); LAND|=LAPL; SEA&=(1-LAPL)
n,lab,st,_=cv2.connectedComponentsWithStats(LAND,connectivity=8)
for i in range(1,n):
    if st[i,4]<14: LAND[lab==i]=0
# ---- buildings
def area(p): p=np.array(p);x,z=p[:,0],p[:,1];return .5*float(np.sum(x*np.roll(z,-1)-np.roll(x,-1)*z))
raw=[]
for e in ov:
    t=T(e)
    if 'building' not in t or t.get('building') in('no',): continue

    for o,I in poly(e):
        if len(o)<4: continue
        q=[o[0]]
        for a in o[1:]:
            if math.hypot(a[0]-q[-1][0],a[1]-q[-1][1])>.25:q.append(a)
        if math.hypot(q[0][0]-q[-1][0],q[0][1]-q[-1][1])<.3:q.pop()
        # drop collinear points
        r=[];m=len(q)
        for i in range(m):
            a,b,c=q[i-1],q[i],q[(i+1)%m];cr=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);l=math.hypot(c[0]-a[0],c[1]-a[1])
            if abs(cr)>.12*max(l,.1): r.append(b)
        if len(r)<3: continue
        A=area(r)
        if abs(A)<12: continue
        if A<0:r=r[::-1]
        raw.append((r,abs(A),t,I))
# the map sometimes has a building drawn twice, or a tower drawn on top of its base. Keep one, and tuck towers in a little
from shapely.geometry import Polygon
from shapely.strtree import STRtree
def lev(t):
    try: return float(str(t.get('height')).replace('m',''))
    except: pass
    try: return float(t['building:levels'])*3.2
    except: return 0
sh=[Polygon(r).buffer(0) for r,*_ in raw]; tr=STRtree(sh); order_=sorted(range(len(raw)),key=lambda i:-raw[i][1]); drop=set(); inset={}
for i in order_:
    if i in drop: continue
    for j in tr.query(sh[i]):
        j=int(j)
        if j==i or j in drop or raw[j][1]>raw[i][1] or (raw[j][1]==raw[i][1] and j<i): continue
        f=sh[i].intersection(sh[j]).area/max(sh[j].area,1)
        if f>.8:
            if raw[j][1]>.8*raw[i][1] or lev(raw[j][2])<=lev(raw[i][2])+3: drop.add(j); 
            else: inset[j]=.25
            if j in drop and lev(raw[j][2])>lev(raw[i][2]) and raw[j][1]>.8*raw[i][1]: raw[i][2]['height']=str(lev(raw[j][2]))
        elif f>.06:
            d=sh[j].difference(sh[i].buffer(.05))
            if d.geom_type=='MultiPolygon': d=max(d.geoms,key=lambda q:q.area)
            if d.area>12 and len(d.interiors)==0: sh[j]=d; inset[j]=-1
            else: drop.add(j)
r2=[]
for i,(r,A,t,I) in enumerate(raw):
    if i in drop: continue
    if i in inset:
        q=sh[i].buffer(-.25,join_style=2) if inset[i]>0 else sh[i]
        q=q.simplify(.15)
        if q.is_empty or q.geom_type!='Polygon' or q.area<12: continue
        r=list(q.exterior.coords)[:-1]; A=q.area
        if area(r)<0: r=r[::-1]
    r2.append((r,A,t,I))
print('dropped',len(drop),'trimmed',len(inset)); raw=r2
# ---- the race circuit: keep every building clear of it
LAP=np.array(json.load(open(R+'lap.json'))); NL=len(LAP); TUN=(556,728)
LAPH=np.interp(np.arange(NL),[0,40,64,80,120,160,200,240,280,320,360,400,440,480,520,556,600,640,680,728,760,800,840,900,1040,1080,1120,NL],[5.6,6.6,8.2,9.4,15.4,22.8,30,36.6,43,45.5,41,33,24.5,17.5,11.5,8.8,8.2,7.6,6.9,5.2,3.6,2.15,1.95,1.95,2.5,3.2,4.4,5.6]); LAPH=ni.gaussian_filter1d(LAPH,9,mode='wrap')
from shapely.geometry import LineString
lapA=LineString(np.vstack([LAP,LAP[:1]])).buffer(6.3); lapT=LineString(LAP[TUN[0]:TUN[1]+1]).buffer(7.6,cap_style=2); r3=[]; cut=0
for r,A,t,I in raw:
    p=Polygon(r,[h for h in I if len(h)>3]).buffer(0)
    if not p.intersects(lapA) and not p.intersects(lapT): r3.append((r,A,t,I)); continue
    d=p.difference(lapA).difference(lapT); cut+=1
    for q in (d.geoms if hasattr(d,'geoms') else [d]):
        q=q.simplify(.2)
        if q.is_empty or q.geom_type!='Polygon' or q.area<40: continue
        c=list(q.exterior.coords)[:-1]
        if area(c)<0: c=c[::-1]
        r3.append((c,q.area,dict(t),[list(h.coords) for h in q.interiors]))
raw=r3; print('buildings trimmed for the circuit',cut)
# ---- streets
WID={'primary':9,'secondary':8,'tertiary':7,'residential':6,'living_street':5,'service':4.2,'unclassified':5.5,'primary_link':5,'secondary_link':5}
roads=[];walk=[];
roads.append(([tuple(p) for p in LAP]+[tuple(LAP[0])],10.6,'race',2,True))
for e in ov:
    t=T(e);h=t.get('highway')
    if not h or not e.get('g') or e['k']!='w': continue
    g=[P(q) for q in e['g']]
    try: lay=int(t.get('layer','0'))
    except: lay=0
    if t.get('tunnel') in('yes','building_passage') or lay<0 or t.get('indoor')=='yes' or t.get('covered')=='yes': continue
    try: ln=float(t.get('lanes','0'))
    except: ln=0
    if h in WID:
        w=WID[h]
        if ln: w=max(w if ln>1 else 4.4,ln*3.25+.6)
        if t.get('service') in('parking_aisle','driveway'): w=min(w,3.6)
        roads.append((g,w,h,ln,t.get('oneway')=='yes'))
    elif h in('footway','steps','path','pedestrian','cycleway'): walk.append((g,h,t.get('footway'),t.get('step_count')))
BLD=ras([(r,[[tuple(q) for q in h] for h in I]) for r,A,t,I in raw if t.get('wall')!='no' and t.get('building') not in('roof','canopy')])
ROAD=ras([],[(g,w) for g,w,*_ in roads])&LAND&(1-PIER)
ROAD=cv2.morphologyEx(ROAD,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))
near=cv2.dilate(BLD,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))
ROAD&=(1-near)
LAPR=ras([],[(roads[0][0],10.6)]); ROAD|=LAPR&LAND&(1-PIER)
# keep the quay edge walkable
edge=cv2.erode(LAND,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7)),borderValue=1); ROAD&=(edge|LAPR)
n,lab,st,_=cv2.connectedComponentsWithStats(ROAD,connectivity=4)
for i in range(1,n):
    if st[i,4]<60: ROAD[lab==i]=0
G=[];SAND=[];POOL=[];PLAZA=[]
for e in ov:
    t=T(e)
    if t.get('landuse') in('grass','forest','flowerbed','orchard','meadow','cemetery') or t.get('leisure') in('garden','park') or t.get('natural') in('wood','scrub','grassland'): G+=poly(e)
    if t.get('natural')=='beach': SAND+=poly(e)
    if t.get('leisure')=='swimming_pool' and t.get('location')!='indoor': POOL+=[(o,I) for o,I in poly(e) if abs(area(o))>40 and np.min(np.hypot(LAP[:,0]-np.mean([q[0] for q in o]),LAP[:,1]-np.mean([q[1] for q in o])))>14]
GR=ras(G)&LAND&(1-ROAD)&(1-near)
foot=ras([],[(g,2.4) for g,*_ in walk]); GR&=(1-foot)
SD=ras(SAND)&LAND&(1-BLD); PL=ras(POOL)&LAND&(1-BLD); GR&=(1-PL)&(1-SD); ROAD&=(1-PL)
# steep hillside with nothing on it is planted
# ---- heights
g1=np.arange(S)+.5; XX,ZZ=np.meshgrid(X0+g1,Z0+g1)
H=demS(XX,ZZ).astype(np.float32); H=cv2.GaussianBlur(H,(0,0),3)
dsea=cv2.distanceTransform((1-SEA),cv2.DIST_L2,5)
# the elevation data smears the hills into the port. Pull it back to the real street levels at known places
from scipy.interpolate import RBFInterpolator
KNOWN=[(-190,-200,8.6),(-210,-165,7.6),(-223,-110,6.8),(-224,-64,6.2),(-222,-29,5.8),(-217,18,5.4),(-212,64,5.1),(-207,82,5),(-198,113,4.8),(-185,159,4.6),(-171,199,4.3),(-150,235,3.9),(-120,268,3.3),(-65,275,2.6),
 (-262,-20,7.2),(-268,60,7),(-262,120,6.6),(-240,190,6.2),(-205,235,5.6),(-250,-120,8.6),(-232,-222,10),(-285,-140,12.5),(-320,-60,14),(-345,40,14.5),(-352,130,14.5),(-350,210,15),(-346,279,16),(-300,150,10.5),(-300,60,10.5),(-300,230,12),(-250,262,8.5),(-190,275,6),(-150,300,6),
 (-140,-236,11.5),(-60,-252,17),(20,-268,22),(102,-290,27.5),(170,-312,32),(222,-338,36),(250,-390,40.5),(318,-420,44),(346,-467,45.5),(200,-440,44),(120,-420,41)]
gk=np.array([(x,z) for x,z,h in KNOWN],float); dk=np.array([h-float(H[int(z-Z0),int(x-X0)]) for x,z,h in KNOWN])
anc=np.array([(x,z) for x in np.arange(-760,768,110) for z in np.arange(-860,668,110) if np.min(np.hypot(gk[:,0]-x,gk[:,1]-z))>95],float)
rb=RBFInterpolator(np.vstack([gk,anc]),np.concatenate([dk,np.zeros(len(anc))]),kernel='linear',neighbors=40,smoothing=1.5)
q=np.arange(0,S,8)+.5; QX,QZ=np.meshgrid(X0+q,Z0+q); D=rb(np.column_stack([QX.ravel(),QZ.ravel()])).reshape(QX.shape).astype(np.float32); D=cv2.resize(D,(S,S),interpolation=cv2.INTER_CUBIC); H=H+D
harbour=np.zeros((S,S),np.uint8); hp=[(-190,-215),(-40,-238),(200,-262),(330,-300),(420,-285),(480,-60),(420,120),(300,205),(170,232),(-60,270),(-110,262),(-190,150),(-205,20)]
cv2.fillPoly(harbour,[(np.array(hp)-[X0,Z0]).astype(np.int32)],1); hw_=cv2.GaussianBlur(harbour.astype(np.float32),(0,0),4)
cap=1.9+np.maximum(0,dsea-16)*.05+np.maximum(0,dsea-34)*.35
capO=2.2+dsea*1.1
H=np.maximum(H,1.75)
H=H*(1-hw_)+np.minimum(H,cap)*hw_; H=np.minimum(H,capO)
H=cv2.GaussianBlur(H,(0,0),2)
NAT=H.copy()
# the promenade is level with the boulevard; the pool and the port road are a floor below it
prom=ras([p for e in ov if T(e).get('highway')=='pedestrian' and T(e).get('surface')=='asphalt' for p in poly(e)])
k=lambda n:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(n,n))
prom=cv2.morphologyEx(cv2.morphologyEx(prom,cv2.MORPH_CLOSE,k(17)),cv2.MORPH_OPEN,k(9)); prom=cv2.morphologyEx(prom|cv2.erode(cv2.dilate(prom,k(9)),k(9)),cv2.MORPH_CLOSE,k(9))
zone=np.zeros((S,S),np.uint8); zp=[(-176,-184),(-150,-190),(-60,-222),(-20,-222),(-20,248),(-62,262),(-92,282),(-215,282),(-240,0),(-235,-184)]
cv2.fillPoly(zone,[(np.array(zp)-[X0,Z0]).astype(np.int32)],1)
west=ras([],[([P(q) for q in e['g']],16) for e in ov if T(e).get('name')=='Boulevard Albert 1er' and e.get('g')]); blk=prom|cv2.dilate(west,k(9))|(((XX<-190)&(np.abs(ZZ)<290))|((ZZ>140)&(XX<-150))|((ZZ>205)&(XX<-118))).astype(np.uint8)
n,lab=cv2.connectedComponents(zone&(1-blk)); LOW=(lab==lab[int(45-Z0),int(-159-X0)]).astype(np.uint8); LOW=cv2.morphologyEx(LOW,cv2.MORPH_OPEN,k(7))
# straight, smooth wall line
LOW=(cv2.GaussianBlur(LOW.astype(np.float32),(0,0),3.2)>.5).astype(np.uint8); LOW[(prom>0)&(cv2.distanceTransform(prom,cv2.DIST_L2,5)>3)]=0
line=[np.round((np.array(zp[i:i+2])-[X0,Z0])).astype(np.int32) for i in(0,1,2,3,4,5)]
ed=np.ones((S,S),np.uint8)
for l in line: cv2.polylines(ed,[l],False,0,2)
bl=np.clip(cv2.distanceTransform(ed,cv2.DIST_L2,5)/16,0,1); bl=bl*bl*(3-2*bl)
HL=NAT*(1-bl)+(1.9+np.clip((dsea-18)*.02,0,.4))*bl; HL=np.where(LOW>0,HL,1.9)
bc=np.zeros((S,S),np.uint8); cl=np.zeros((S,S),np.float32)
for e in ov:
    if T(e).get('name')=='Boulevard Albert 1er' and T(e).get('highway')=='secondary' and e.get('g'):
        g=[P(q) for q in e['g']]
        for a_,b_ in zip(g,g[1:]):
            m=max(1,int(math.hypot(b_[0]-a_[0],b_[1]-a_[1])))
            for i in range(m+1):
                x,z=a_[0]+(b_[0]-a_[0])*i/m,a_[1]+(b_[1]-a_[1])*i/m; bc[int(z-Z0),int(x-X0)]=1; cl[int(z-Z0),int(x-X0)]=np.interp(z,[-200,-165,-110,-29,64,159,235,280],[8.6,7.6,6.8,5.8,5.1,4.6,3.9,2.8])
d_,l_=cv2.distanceTransformWithLabels(1-bc,cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); lu=np.zeros(l_.max()+1,np.float32); lu[l_[bc>0]]=cl[bc>0]; blv=cv2.GaussianBlur(lu[l_],(0,0),4)
wp=cv2.dilate(prom|ras([],[([P(q) for q in e['g']],14) for e in ov if T(e).get('name')=='Boulevard Albert 1er' and e.get('g')]),k(9)); dd=cv2.distanceTransform(1-wp,cv2.DIST_L2,5); w_=np.clip(1-dd/14,0,1); w_=np.where((ZZ>-200)&(ZZ<285),w_*w_*(3-2*w_),0).astype(np.float32); w_=cv2.GaussianBlur(w_,(0,0),3)
H=H*(1-w_)+blv*w_
# continue the upper level a little past the edge so the top of the wall is flat
# roads: level from side to side, smooth along
from scipy.spatial import cKDTree
import scipy.sparse as sp, scipy.sparse.linalg as spl
def level(H,lv):
    # every street is a string of points 2 m apart. Find heights that follow the hill, bend gently, agree at crossings and agree
    # wherever two streets touch, then hold each street flat from side to side
    Hs=cv2.GaussianBlur(H,(0,0),5); PT=[];Wd=[];chain=[];known={}
    lapTree=cKDTree(LAP)
    for g,w,h,*_ in roads:
        pts=[]
        for a,b in zip(g,g[1:]):
            L=math.hypot(b[0]-a[0],b[1]-a[1]);k=max(1,round(L/2)); pts+=[(a[0]+(b[0]-a[0])*i/k,a[1]+(b[1]-a[1])*i/k) for i in range(k)]
        pts.append(g[-1]); run=[]
        for x,z in pts:
            ok=X0+1<x<X0+W-1 and Z0+1<z<Z0+W-1 and LOW[int(z-Z0),int(x-X0)]==lv
            if ok:
                run.append(len(PT))
                if h=='race': known[len(PT)]=float(LAPH[lapTree.query((x,z))[1]])
                PT.append((x,z)); Wd.append(w)
            elif run: chain.append(run); run=[]
        if run: chain.append(run)
    P_=np.array(PT);Wd=np.array(Wd);n=len(P_); base=Hs[(P_[:,1]-Z0).astype(int),(P_[:,0]-X0).astype(int)]
    R=[];Cc=[];V=[];B=[];k=0
    def row(ix,v,b):
        nonlocal k
        R.extend([k]*len(ix));Cc.extend(ix);V.extend(v);B.append(b);k+=1
    for i in range(n): row([i],[12 if i in known else .12],12*known[i] if i in known else .12*base[i])
    for r in chain:
        for a,b in zip(r,r[1:]): row([a,b],[.5,-.5],0)
        for a,b,c in zip(r,r[1:],r[2:]): row([a,b,c],[2,-4,2],0)
    tr=cKDTree(P_); of=np.zeros(n,int)
    for q,r in enumerate(chain): of[r]=q
    # two streets touch if there is nothing but road between them; tie each point to the closest point of the other street
    pr=tr.query_pairs(15,output_type='ndarray'); pr=pr[of[pr[:,0]]!=of[pr[:,1]]]; pr=np.vstack([pr,pr[:,::-1]]); d=np.hypot(*(P_[pr[:,0]]-P_[pr[:,1]]).T); o=np.lexsort((d,of[pr[:,1]],pr[:,0])); pr=pr[o];d=d[o]
    first=np.ones(len(pr),bool); first[1:]=(pr[1:,0]!=pr[:-1,0])|(of[pr[1:,1]]!=of[pr[:-1,1]]); pr=pr[first];d=d[first]; tie=np.ones(len(pr),bool); lim=(Wd[pr[:,0]]+Wd[pr[:,1]])/2
    for f in np.linspace(.1,.9,9):
        m_=P_[pr[:,0]]*(1-f)+P_[pr[:,1]]*f; tie&=(ROAD[(m_[:,1]-Z0).astype(int),(m_[:,0]-X0).astype(int)]>0)|(d<lim*.8)
    pr=pr[tie];d=d[tie]
    for (a,b),q in zip(pr,d): w=2.5/(1+q*.25); row([a,b],[w,-w],0)
    A0=sp.csr_matrix((V,(R,Cc)),shape=(k,n)); B0=np.array(B); hh=spl.spsolve((A0.T@A0).tocsc(),A0.T@B0)
    ed=np.array([(a,b) for r in chain for a,b in zip(r,r[1:])]); el_=np.maximum(np.hypot(*(P_[ed[:,0]]-P_[ed[:,1]]).T),.5)
    for it in range(12): # nothing steeper than about one in seven
        g_=(hh[ed[:,1]]-hh[ed[:,0]])/el_; st=np.abs(g_)>.125; ne=int(st.sum())
        if not ne: break
        e=ed[st]; wv=3.; A1=sp.csr_matrix((np.tile([-wv,wv],ne),(np.repeat(np.arange(ne),2),e.ravel())),shape=(ne,n)); B1=wv*np.sign(g_[st])*.125*el_[st]
        A=sp.vstack([A0,A1]).tocsr(); hh=spl.spsolve((A.T@A).tocsc(),A.T@np.concatenate([B0,B1]))
    print('street points',n,'tied',len(pr),'still steep',ne,'moved',float(np.abs(hh-base).mean()),float(np.abs(hh-base).max()))
    # paint: each spot takes the average of the streets near it, weighted hard toward the closest
    yy,xx=np.mgrid[0:S,0:S]; q=np.column_stack([xx.ravel()+.5+X0,yy.ravel()+.5+Z0]); d,ix=tr.query(q,k=8,distance_upper_bound=22); bad=~np.isfinite(d); ix[bad]=0; e=np.maximum(d-Wd[ix]/2,-50); e[bad]=1e3; em=e.min(1,keepdims=True); w=np.exp(-(e-em)/.9)*(~bad); near_h=((hh[ix]*w).sum(1)/np.maximum(w.sum(1),1e-9)).reshape(S,S).astype(np.float32); em=em.reshape(S,S)
    wgt=np.clip(1-(em-2.6)/7,0,1).astype(np.float32); wgt=wgt*wgt*(3-2*wgt); H2=H*(1-wgt)+near_h*wgt; return cv2.GaussianBlur(H2,(0,0),1.1)
H=level(H,0); HL=level(HL,1); HL=np.where(LOW>0,HL,HL)
H0=H; H=np.where(LOW>0,HL,H0)
# the tunnel is cut in as a trench with a road at the bottom. The game puts the walls and roof on
tl=ras([],[([tuple(p) for p in LAP[TUN[0]-2:TUN[1]+3]],18)]); yy,xx=np.nonzero(cv2.dilate(tl,np.ones((5,5),np.uint8))); dq,iq=cKDTree(LAP).query(np.column_stack([xx+.5+X0,yy+.5+Z0]));
inT=(iq>=TUN[0]-2)&(iq<=TUN[1]+2); H[yy[inT],xx[inT]]=LAPH[iq[inT]]; H0[yy[inT],xx[inT]]=LAPH[iq[inT]]
# the ground meets each building at one clean line: carry the street level in under the walls, then smooth it
if 1:
    free=(BLD==0).astype(np.uint8); _,lb=cv2.distanceTransformWithLabels(1-free,cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); f_=free>0
    lt=np.zeros(lb.max()+1,np.float32); lt[lb[f_]]=H[f_]; di=cv2.distanceTransform(BLD,cv2.DIST_L2,5); Hf=np.where(f_,H,lt[lb]).astype(np.float32); wB=np.clip(1-(di-3)/6,0,1); Hf=np.where(f_,H,Hf*wB+H*(1-wB)).astype(np.float32)
    nearB=np.clip(1-(cv2.distanceTransform(free,cv2.DIST_L2,5)-2)/3,0,1)*(ROAD==0); fr_=free.astype(np.float32); sm_=cv2.GaussianBlur(H*fr_,(0,0),2.6)/np.maximum(cv2.GaussianBlur(fr_,(0,0),2.6),1e-3); H=(Hf*(1-nearB)+sm_*nearB).astype(np.float32); H0=np.where(LOW>0,H0,H)
# last word on the lap: flat from kerb to kerb, blended into the street around it
dl,il=cKDTree(LAP).query(np.column_stack([XX.ravel(),ZZ.ravel()]),k=2); wl_=1/np.maximum(dl,.05); lh=((LAPH[il]*wl_).sum(1)/wl_.sum(1)).reshape(S,S); dl=dl[:,0].reshape(S,S); wl_=np.clip(1-(dl-5.9)/4,0,1); wl_=(wl_*wl_*(3-2*wl_)).astype(np.float32)
H=(H*(1-wl_)+lh*wl_).astype(np.float32); H0=np.where(LOW>0,H0,H)
H[PL>0]=0
plb=cv2.dilate(PL,np.ones((9,9),np.uint8))
n,lab=cv2.connectedComponents(plb); 
for i in range(1,n):
    m=lab==i; rim=m&(PL==0); v=float(np.median(H[rim])); H[m]=v
H[PIER>0]=1.15
H[(LAND==0)]=np.where(cv2.dilate(PIER,np.ones((5,5),np.uint8))>0,1.15,1.9)[LAND==0]
# sea-side heights bleed properly: use nearest land height
_,lb=cv2.distanceTransformWithLabels((1-LAND).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); lt=np.zeros(lb.max()+1,np.float32); L1=LAND>0; lt[lb[L1]]=H[L1]; H=np.where(L1,H,lt[lb])
HL=np.where(LOW>0,H,cv2.blur(H,(1,1))); HU=np.where(LOW>0,H0,H)
_,lb=cv2.distanceTransformWithLabels((1-LOW).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); lt=np.zeros(lb.max()+1,np.float32); lt[lb[LOW>0]]=H[LOW>0]; HL=lt[lb]
up_=((LOW==0)).astype(np.uint8); _,lb=cv2.distanceTransformWithLabels(1-up_,cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); lt=np.zeros(lb.max()+1,np.float32); lt[lb[up_>0]]=H0[up_>0]; HU=np.where((LOW>0)&(cv2.distanceTransform(LOW,cv2.DIST_L2,5)<14),lt[lb],HU)
sl=np.hypot(*np.gradient(np.where(LOW>0,HL,HU))); STEEP=((sl>.42)&(BLD==0)&(ROAD==0)&(LAND>0)&(PIER==0)).astype(np.uint8); STEEP=cv2.morphologyEx(STEEP,cv2.MORPH_OPEN,np.ones((5,5),np.uint8)); GR=((GR|STEEP)&(1-foot)).astype(np.uint8)
dr=cv2.distanceTransform(1-ROAD,cv2.DIST_L2,5); ped=ras([p for e in ov if (T(e).get('highway')=='pedestrian' and T(e).get('surface')!='asphalt') or T(e).get('place')=='square' for p in poly(e) if len(p[0])>3])
dp=cv2.distanceTransform(1-PL,cv2.DIST_L2,5); rnd=lambda x,z,r:(np.hypot(XX-x,ZZ-z)<r)
PLZ=((ped>0)|((LOW>0)&((dsea<11)|(dp<15)))|rnd(-157,-40,19)|rnd(296,-474,38)|rnd(320,-418,30)|((XX>330)&(ZZ>-160)&(ZZ<190))).astype(np.uint8)&LAND&(1-ROAD)&(1-BLD)&(1-PL)&(1-prom)
HARD=((dr<3.6)|(foot>0)|(prom>0)|(PLZ>0)|(LOW>0)|((dsea<20)&(H<3.4)&(harbour>0))|(PIER>0)).astype(np.uint8)
GR=((GR>0)&(PLZ==0)&(prom==0)|(HARD==0)|((STEEP>0)&(dr>1.8)&(LOW==0))).astype(np.uint8)&LAND&(1-ROAD)&(1-BLD)&(1-PL)&(1-SD)&(1-PIER); GR&=(1-ras([],[([tuple(p) for p in LAP[TUN[0]-2:TUN[1]+3]],22)])); GR=cv2.morphologyEx(GR,cv2.MORPH_OPEN,np.ones((3,3),np.uint8)); PLZ&=(1-GR)
gy_,gx_=np.gradient(np.where(LOW>0,HL,HU)); g_=np.hypot(gx_,gy_)[(cv2.erode(ROAD,np.ones((3,3),np.uint8))>0)]; print('street slope 50/90/99/max',np.percentile(g_,[50,90,99,99.9,100]))
print('H',H[LAND>0].min(),H.max(),'road',ROAD.mean(),'green',GR.mean(),'bld',BLD.mean())
# ---- far ground: 16 m grid, 6 km across
fs=16;fn=420;fx=np.arange(fn)*fs-3360;FX,FZ=np.meshgrid(fx,fx); FH=demS(FX,FZ).astype(np.float32); 
fi=(FX-X0).astype(int);fj=(FZ-Z0).astype(int);ok=(fi>=0)&(fi<S)&(fj>=0)&(fj<S); inn=np.zeros(FH.shape,bool);inn[ok]=True
bs=np.zeros_like(FH);bs[ok]=(SEA&(1-PIER))[fj[ok],fi[ok]]; FH[ok]=np.maximum(H[fj[ok],fi[ok]],1)
FH=np.where((~inn&(FH<.8))|(bs>0),-6,np.maximum(FH,1.5))
# ---- building heights
random.seed(5); out=[]
HV=np.where(LOW>0,HL,HU)
def gh(x,z):
    i,j=int(x-X0),int(z-Z0)
    return float(HV[j,i]) if 0<=i<S and 0<=j<S else max(2.,float(demS([x],[z])[0]))
def zone(x,z):
    if 230<z<560 and -370<x<330 and gh(x,z)>28: return 'rock'
    if -330<x<-110 and -190<z<290: return 'conda'
    if x>60 and z<-330: return 'casino'
    return 'hill'
SPEC={'Le Schuylkill':78,'Yacht Club de Monaco':17,'Quai Kennedy':5}
for r,A,t,I in raw:
    p=np.array(r);cx,cz=p.mean(0)
    if not(-1300<cx<1100 and -1500<cz<1100): continue
    i,j=int(cx-X0),int(cz-Z0)
    if box(cx,cz) and PIER[j,i]: continue
    z=zone(cx,cz); h=None
    try: h=float(str(t.get('height')).replace('m',''))
    except: pass
    if not h:
        try: h=float(t['building:levels'])*3.2+.8
        except: pass
    if t.get('name') in SPEC: h=SPEC[t['name']]
    kind=0
    if t.get('building') in('roof','canopy') or t.get('wall')=='no': kind=1
    if t.get('building') in('church','cathedral','chapel','palace') or t.get('amenity')=='place_of_worship' or t.get('historic') in('castle','fort'): kind=2
    if math.hypot(cx-365,cz+472)<12 and A>4000: kind=3;h=21  # the casino
    if math.hypot(cx-268,cz+427)<12 and A>4000: h=29  # the grand hotel next door
    if math.hypot(cx-322,cz+551)<12 and A>3000: h=16
    if kind!=3 and t.get('building') in('garage','shed','hut','service','kiosk','greenhouse','container','toilets'): h=h or 3.2
    if not h:
        if z=='rock': h=random.choice([9.6,12.8,12.8,16])
        elif z=='conda': h=random.choice([16,19.2,19.2,22.4,25.6]) if A>90 else 9
        elif z=='casino': h=random.choice([22.4,25.6,28.8,32,35]) if A>250 else random.choice([12.8,16,19.2])
        else: h=random.choice([12.8,16,19.2,22.4,28.8]) if A>220 else random.choice([6.4,9.6,12.8])
        if A<40: h=min(h,3.6)
        if box(cx,cz) and LOW[j,i] and A<400: h=3.2  # pool hut and kiosks
        if A>4500 and not t.get('building:levels') and kind==0 and h>30: h=15
        if gh(cx,cz)<3.2 and z!='conda' and harbour[min(max(j,0),S-1),min(max(i,0),S-1)]: h=min(h,6.8)
        if kind==1: h=3.6
        if kind==2: h=max(h,14)
    if box(cx,cz) and LOW[min(max(j,0),S-1),min(max(i,0),S-1)] and A<500: h=3.2
    hs=[gh(x,zz) for x,zz in r]
    out.append([round(h,1),kind,{'rock':0,'conda':1,'casino':2,'hill':3}[z],[round(v,1) for q in r for v in q]])
print('buildings',len(out))
trees=[]
for e in ov:
    t=T(e)
    if t.get('natural')=='tree' and e['k']=='n':
        x,z=P(e['g'][0]); s=(t.get('genus','')+t.get('species','')+t.get('leaf_type','')+t.get('species:en','')+t.get('taxon','')).lower()
        if box(x,z): trees.append([round(x,1),round(z,1),1 if 'phoenix' in s or 'washington' in s or 'palm' in s or 'trachy' in s else 0])
rows=[]
for e in ov:
    if T(e).get('natural')=='tree_row' and e.get('g'):
        g=[P(q) for q in e['g']]
        for a,b in zip(g,g[1:]):
            L=math.hypot(b[0]-a[0],b[1]-a[1]);k=max(1,int(L/8))
            for i in range(k):
                x,z=a[0]+(b[0]-a[0])*i/k,a[1]+(b[1]-a[1])*i/k
                if box(x,z):trees.append([round(x,1),round(z,1),0])
print('trees',len(trees),C.Counter(t[2] for t in trees))
benches=[[round(v,1) for v in P(e['g'][0])]+[int(float(T(e).get('direction','-1'))) if str(T(e).get('direction','x')).replace('.','').isdigit() else -1] for e in ov if T(e).get('amenity')=='bench' and e['k']=='n']
benches=[b for b in benches if box(b[0],b[1])]
rl=[[round(w,1),['primary','secondary','tertiary','residential'].index(h) if h in('primary','secondary','tertiary','residential') else 4,int(ln),int(ow),[round(v,1) for q in g for v in q]] for g,w,h,ln,ow in roads if h!='race' and any(box(*q) for q in g)]
wl=[[1 if h=='steps' else 0,[round(v,1) for q in g for v in q]] for g,h,f,s in walk if any(box(*q) for q in g)]
plist=[[round(v,1) for q in g for v in q] for g,_ in pierL]
pools=[[round(v,1) for q in o for v in q] for o,I in POOL if box(*np.array(o).mean(0))]
HV2=np.where(LOW>0,HL,HU); lap=[[round(float(x),2),round(float(z),2),round(float(HV2[int(z-Z0),int(x-X0)]),2)] for x,z in LAP]
json.dump(dict(lap=lap,tunnel=TUN,x0=X0,z0=Z0,n=S,fn=fn,fs=fs,b=out,roads=rl,walks=wl,trees=trees,benches=benches,pools=pools,piers=plist),open('city.json','w'),separators=(',',':'))
# ---- rasters: heights at 2 m, distance fields at 1 m but measured on a 0.25 m drawing so edges come out straight
h2=cv2.resize(HU,(S//2,S//2),interpolation=cv2.INTER_AREA); hl2=cv2.resize(HL,(S//2,S//2),interpolation=cv2.INTER_AREA)
box2=np.zeros((S//2,S//2),bool); box2[(-230-Z0)//2:(300-Z0)//2,(-250-X0)//2:(0-X0)//2]=True; hl2=np.where(box2,hl2,h2)
SS=S*4;pp=.25
def fine(polys,lines=()): return ras(polys,lines,SS,X0,Z0,pp)
def enc(m,s=6):
    d=np.where(m>0,cv2.distanceTransform(m,cv2.DIST_L2,5)-.5,-(cv2.distanceTransform(1-m,cv2.DIST_L2,5)-.5))*pp
    d=cv2.resize(d.astype(np.float32),(S,S),interpolation=cv2.INTER_AREA); return np.round((np.clip(d/s,-1,1)*.5+.5)*254).astype(np.uint8)
el=lambda n:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(n,n))
up=lambda m:cv2.resize(m,(SS,SS),interpolation=cv2.INTER_NEAREST)
im=np.zeros((SS,SS),np.uint8)
for e in ov:
    if T(e).get('natural')=='coastline' and e.get('g'): cv2.polylines(im,[np.round((np.array([P(q) for q in e['g']])-[X0,Z0])/pp*16).astype(np.int32)],False,1,2,shift=4)
o=im.copy()
for x,z in [(600,300),(100,0),(-330,632)]: cv2.floodFill(o,np.zeros((SS+2,SS+2),np.uint8),(int((x-X0)/pp),int((z-Z0)/pp)),2)
fS=(o==2).astype(np.uint8); fS=cv2.dilate(fS,el(3)); fS&=(1-fine([],[([tuple(p) for p in _l]+[tuple(_l[0])],22)])); fP=fine(piers,pierL)&fS
# keep only bits that survived the clean up on the coarse map
def keep(f,c,m=3): return f&up(cv2.dilate(c,np.ones((m,m),np.uint8)))
fL=keep(((1-fS)|fP).astype(np.uint8),LAND,5); fB=fine([(r,[[tuple(q) for q in h] for h in I]) for r,A,t,I in raw if t.get('wall')!='no' and t.get('building') not in('roof','canopy')])
fR=fine([],[(g,w) for g,w,*_ in roads]); fR=cv2.morphologyEx(fR,cv2.MORPH_CLOSE,el(13)); fR&=(1-cv2.dilate(fB,el(15)))&cv2.erode(fL,el(25),borderValue=1)&(1-fP); fR|=fine([],[(roads[0][0],10.6)])&(1-fP); fR=keep(fR,ROAD,11)
fPL=fine(POOL)&fL&(1-fB); fR&=(1-fPL); fR=cv2.morphologyEx(fR,cv2.MORPH_OPEN,el(9)); fR=cv2.morphologyEx(fR,cv2.MORPH_CLOSE,el(9))
fG=cv2.resize(cv2.GaussianBlur(GR.astype(np.float32),(0,0),.8),(SS,SS),interpolation=cv2.INTER_CUBIC); fG=((fG>.5)&(fR==0)&(fPL==0)).astype(np.uint8); fD=fine(SAND)&fL&(1-fB)
sm=lambda m,g=1.0:(cv2.resize(cv2.GaussianBlur(m.astype(np.float32),(0,0),g),(SS,SS),interpolation=cv2.INTER_CUBIC)>.5).astype(np.uint8)
fW=sm(LOW,1.6); fZ=sm(PLZ)&(1-fR)&(1-fPL)
f=[np.round((h2+20)*100).astype('<u2').tobytes(),np.round((hl2+20)*100).astype('<u2').tobytes(),np.round((FH+20)*20).astype('<u2').tobytes()]
f+=[enc(m).tobytes() for m in(fL,fR,fG,fD,fPL,fB,fW,fZ)]
f.append((PIER).astype(np.uint8).tobytes())
b=b''.join(f);open('city.bin','wb').write(b);print(len(b),len(gzip.compress(b,9)),len(gzip.compress(open('city.json','rb').read(),9)))
im=np.full((S,S,3),200,np.uint8);im[SEA>0]=(200,120,40);im[GR>0]=(70,150,70);im[ROAD>0]=(70,70,70);im[BLD>0]=(150,190,230);im[SD>0]=(120,220,240);im[PL>0]=(255,200,0);im[PIER>0]=(60,100,160)
im[PLZ>0]=(190,215,225);im[prom>0]=(120,110,170);im[(cv2.Canny(LOW*255,50,100)>0)]=(0,0,255)
gy,gx=np.gradient(np.where(LOW>0,HL,HU));sh=np.clip(1-(gx+gy)*.45,.5,1.4);im=np.clip(im*sh[...,None],0,255).astype(np.uint8)
cv2.imwrite('raw/bake.png',im)
c=np.full((SS,SS,3),255,np.uint8);c[fL>0]=200;c[fB>0]=(150,190,230);c[fR>0]=90
x,z=int((505-60-X0)*4),int((-10-60-Z0)*4); cv2.imwrite('raw/jet.png',c[z:z+480,x:x+480]); x,z=int((-160-60-X0)*4),int((-190-60-Z0)*4); cv2.imwrite('raw/jet2.png',c[z:z+480,x:x+480])
if len(sys.argv)>1:
    gy_,gx_=np.gradient(np.where(LOW>0,HL,HU)); g_=np.hypot(gx_,gy_)*(cv2.erode(ROAD,np.ones((3,3),np.uint8))>0); bad=(g_>.35).astype(np.uint8); n_,lb_,st_,c_=cv2.connectedComponentsWithStats(cv2.dilate(bad,np.ones((5,5),np.uint8)))
    for i in sorted(range(1,n_),key=lambda i:-st_[i,4])[:16]: print(st_[i,4],round(c_[i][0]+X0),round(c_[i][1]+Z0))
    for e in ov:
        t=T(e)
        if t.get('highway') in WID and (t.get('bridge') or t.get('layer')): p=P(e['g'][0]); q=P(e['g'][-1]); print(t.get('name'),t.get('highway'),'bridge',t.get('bridge'),'layer',t.get('layer'),t.get('tunnel'),t.get('covered'),[round(v) for v in p+q]) if box(*p) else 0
