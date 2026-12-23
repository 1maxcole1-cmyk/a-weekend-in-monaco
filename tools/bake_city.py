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
# ---- streets
WID={'primary':9,'secondary':8,'tertiary':7,'residential':6,'living_street':5,'service':4.2,'unclassified':5.5,'primary_link':5,'secondary_link':5}
roads=[];walk=[];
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
# keep the quay edge walkable
edge=cv2.erode(LAND,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7)),borderValue=1); ROAD&=edge
n,lab,st,_=cv2.connectedComponentsWithStats(ROAD,connectivity=4)
for i in range(1,n):
    if st[i,4]<60: ROAD[lab==i]=0
G=[];SAND=[];POOL=[];PLAZA=[]
for e in ov:
    t=T(e)
    if t.get('landuse') in('grass','forest','flowerbed','orchard','meadow','cemetery') or t.get('leisure') in('garden','park') or t.get('natural') in('wood','scrub','grassland'): G+=poly(e)
    if t.get('natural')=='beach': SAND+=poly(e)
    if t.get('leisure')=='swimming_pool' and t.get('location')!='indoor': POOL+=[(o,I) for o,I in poly(e) if abs(area(o))>40]
GR=ras(G)&LAND&(1-ROAD)&(1-near)
foot=ras([],[(g,2.4) for g,*_ in walk]); GR&=(1-foot)
SD=ras(SAND)&LAND&(1-BLD); PL=ras(POOL)&LAND&(1-BLD); GR&=(1-PL)&(1-SD); ROAD&=(1-PL)
# steep hillside with nothing on it is planted
# ---- heights
g1=np.arange(S)+.5; XX,ZZ=np.meshgrid(X0+g1,Z0+g1)
H=demS(XX,ZZ).astype(np.float32); H=cv2.GaussianBlur(H,(0,0),3)
dsea=cv2.distanceTransform((1-SEA),cv2.DIST_L2,5)
harbour=np.zeros((S,S),np.uint8); hp=[(-190,-215),(-40,-262),(200,-300),(330,-330),(420,-300),(480,-60),(420,120),(300,205),(170,232),(-60,285),(-150,250),(-215,150),(-225,20)]
cv2.fillPoly(harbour,[(np.array(hp)-[X0,Z0]).astype(np.int32)],1); hw_=cv2.GaussianBlur(harbour.astype(np.float32),(0,0),6)
cap=1.9+np.maximum(0,dsea-14)*.16+np.maximum(0,dsea-45)*.4
capO=2.2+dsea*1.1
H=np.maximum(H,1.75)
H=H*(1-hw_)+np.minimum(H,cap)*hw_; H=np.minimum(H,capO)
H=cv2.GaussianBlur(H,(0,0),2)
# roads: level from side to side, smooth along
tgt=np.zeros((S,S),np.float32);cnt=np.zeros((S,S),np.float32)
for g,w,h,*_ in roads:
    pts=[]
    for a,b in zip(g,g[1:]):
        L=math.hypot(b[0]-a[0],b[1]-a[1]);k=max(1,int(L/1.0)); pts+=[(a[0]+(b[0]-a[0])*i/k,a[1]+(b[1]-a[1])*i/k) for i in range(k)]
    pts.append(g[-1]); p=np.array(pts); ok=(p[:,0]>X0+1)&(p[:,0]<X0+W-1)&(p[:,1]>Z0+1)&(p[:,1]<Z0+W-1); p=p[ok]
    if len(p)<2: continue
    ix=(p[:,0]-X0).astype(int);iz=(p[:,1]-Z0).astype(int); hh=H[iz,ix]; hh=ni.gaussian_filter1d(hh,8,mode='nearest') if len(hh)>6 else hh
    np.add.at(tgt,(iz,ix),hh);np.add.at(cnt,(iz,ix),1)
c=(cnt>0); hc=np.where(c,tgt/np.maximum(cnt,1),0)
d,lbl=cv2.distanceTransformWithLabels((1-c).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
lut=np.zeros(lbl.max()+1,np.float32); lut[lbl[c]]=hc[c]; near_h=lut[lbl]
wgt=np.clip(1-(d-7)/7,0,1); wgt=wgt*wgt*(3-2*wgt)
H2=H*(1-wgt)+near_h*wgt; H2=cv2.GaussianBlur(H2,(0,0),1.6)
H=H2
H[PL>0]=0
plb=cv2.dilate(PL,np.ones((9,9),np.uint8))
n,lab=cv2.connectedComponents(plb); 
for i in range(1,n):
    m=lab==i; rim=m&(PL==0); v=float(np.median(H[rim])); H[m]=v
H[PIER>0]=1.15
H[(LAND==0)]=np.where(cv2.dilate(PIER,np.ones((5,5),np.uint8))>0,1.15,1.9)[LAND==0]
# sea-side heights bleed properly: use nearest land height
_,lb=cv2.distanceTransformWithLabels((1-LAND).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); lt=np.zeros(lb.max()+1,np.float32); L1=LAND>0; lt[lb[L1]]=H[L1]; H=np.where(L1,H,lt[lb])
sl=np.hypot(*np.gradient(H)); STEEP=((sl>.75)&(BLD==0)&(ROAD==0)&(LAND>0)&(PIER==0)).astype(np.uint8); STEEP=cv2.morphologyEx(STEEP,cv2.MORPH_OPEN,np.ones((5,5),np.uint8)); GR=((GR|STEEP)&(1-foot)).astype(np.uint8)
print('H',H[LAND>0].min(),H.max(),'road',ROAD.mean(),'green',GR.mean(),'bld',BLD.mean())
# ---- far ground: 16 m grid, 6 km across
fs=16;fn=420;fx=np.arange(fn)*fs-3360;FX,FZ=np.meshgrid(fx,fx); FH=demS(FX,FZ).astype(np.float32); 
fi=(FX-X0).astype(int);fj=(FZ-Z0).astype(int);ok=(fi>=0)&(fi<S)&(fj>=0)&(fj<S); inn=np.zeros(FH.shape,bool);inn[ok]=True
bs=np.zeros_like(FH);bs[ok]=(SEA&(1-PIER))[fj[ok],fi[ok]]; FH[ok]=np.maximum(H[fj[ok],fi[ok]],1)
FH=np.where((~inn&(FH<.8))|(bs>0),-6,np.maximum(FH,1.5))
# ---- building heights
random.seed(5); out=[]
def gh(x,z):
    i,j=int(x-X0),int(z-Z0)
    return float(H[j,i]) if 0<=i<S and 0<=j<S else max(2.,float(demS([x],[z])[0]))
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
    if 'Casino de Monte' in str(t.get('name')): kind=3;h=22
    if t.get('building') in('garage','shed','hut','service','kiosk','greenhouse','container','toilets'): h=h or 3.2
    if not h:
        if z=='rock': h=random.choice([9.6,12.8,12.8,16])
        elif z=='conda': h=random.choice([16,19.2,19.2,22.4,25.6]) if A>90 else 9
        elif z=='casino': h=random.choice([22.4,25.6,28.8,32,35]) if A>250 else random.choice([12.8,16,19.2])
        else: h=random.choice([12.8,16,19.2,22.4,28.8]) if A>220 else random.choice([6.4,9.6,12.8])
        if A<40: h=min(h,3.6)
        if A>4500 and not t.get('building:levels'): h=min(h,15)
        if gh(cx,cz)<3.2 and z!='conda' and harbour[min(max(j,0),S-1),min(max(i,0),S-1)]: h=min(h,6.8)
        if kind==1: h=3.6
        if kind==2: h=max(h,14)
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
rl=[[round(w,1),['primary','secondary','tertiary','residential'].index(h) if h in('primary','secondary','tertiary','residential') else 4,int(ln),int(ow),[round(v,1) for q in g for v in q]] for g,w,h,ln,ow in roads if any(box(*q) for q in g)]
wl=[[1 if h=='steps' else 0,[round(v,1) for q in g for v in q]] for g,h,f,s in walk if any(box(*q) for q in g)]
plist=[[round(v,1) for q in g for v in q] for g,_ in pierL]
pools=[[round(v,1) for q in o for v in q] for o,I in POOL if box(*np.array(o).mean(0))]
json.dump(dict(x0=X0,z0=Z0,n=S,fn=fn,fs=fs,b=out,roads=rl,walks=wl,trees=trees,benches=benches,pools=pools,piers=plist),open('data/city.json','w'),separators=(',',':'))
# ---- rasters: heights at 2 m, distance fields at 1 m but measured on a 0.25 m drawing so edges come out straight
h2=cv2.resize(H,(S//2,S//2),interpolation=cv2.INTER_AREA)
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
fS=(o==2).astype(np.uint8); fS=cv2.dilate(fS,el(3)); fP=fine(piers,pierL)&fS
# keep only bits that survived the clean up on the coarse map
def keep(f,c,m=3): return f&up(cv2.dilate(c,np.ones((m,m),np.uint8)))
fL=keep(((1-fS)|fP).astype(np.uint8),LAND,5); fB=fine([(r,[[tuple(q) for q in h] for h in I]) for r,A,t,I in raw if t.get('wall')!='no' and t.get('building') not in('roof','canopy')])
fR=fine([],[(g,w) for g,w,*_ in roads]); fR=cv2.morphologyEx(fR,cv2.MORPH_CLOSE,el(13)); fR&=(1-cv2.dilate(fB,el(15)))&cv2.erode(fL,el(25),borderValue=1)&(1-fP); fR=keep(fR,ROAD,11)
fPL=fine(POOL)&fL&(1-fB); fR&=(1-fPL); fR=cv2.morphologyEx(fR,cv2.MORPH_OPEN,el(9)); fR=cv2.morphologyEx(fR,cv2.MORPH_CLOSE,el(9))
fG=cv2.resize(cv2.GaussianBlur(GR.astype(np.float32),(0,0),.8),(SS,SS),interpolation=cv2.INTER_CUBIC); fG=((fG>.5)&(fR==0)&(fPL==0)).astype(np.uint8); fD=fine(SAND)&fL&(1-fB)
f=[np.round((h2+20)*100).astype('<u2').tobytes(),np.round((FH+20)*20).astype('<u2').tobytes()]
f+=[enc(m).tobytes() for m in(fL,fR,fG,fD,fPL,fB)]
f.append((PIER).astype(np.uint8).tobytes())
b=b''.join(f);gzip.open('data/city.bin.gz','wb').write(b);print(len(b),len(gzip.compress(b,9)),len(gzip.compress(open('city.json','rb').read(),9)))
im=np.full((S,S,3),200,np.uint8);im[SEA>0]=(200,120,40);im[GR>0]=(70,150,70);im[ROAD>0]=(70,70,70);im[BLD>0]=(150,190,230);im[SD>0]=(120,220,240);im[PL>0]=(255,200,0);im[PIER>0]=(60,100,160)
gy,gx=np.gradient(H);sh=np.clip(1-(gx+gy)*.45,.5,1.4);im=np.clip(im*sh[...,None],0,255).astype(np.uint8)
cv2.imwrite('raw/bake.png',im)
