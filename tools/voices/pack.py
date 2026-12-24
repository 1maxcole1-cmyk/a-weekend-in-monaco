# turn the rendered voices into small mp3s, and mix the background beds
import numpy as np, soundfile as sf, os, subprocess, glob, sys
from scipy.signal import butter, sosfilt, fftconvolve
W='tools/voices/wav/'; O='./audio/'; os.makedirs(O,exist_ok=True); R=24000
rng=np.random.default_rng(3)
def enc(x,name,br):
    sf.write('/tmp/_p.wav',x.astype(np.float32),R); subprocess.run(['ffmpeg','-y','-loglevel','error','-i','/tmp/_p.wav','-ac','1','-ar','24000','-b:a',br,O+name+'.mp3'],check=True)
def trim(x):
    e=np.abs(x)>0.012; i=np.flatnonzero(e); return x[max(0,i[0]-240):i[-1]+1400] if len(i) else x
V={}
for f in sorted(glob.glob(W+'*.wav')):
    x,_=sf.read(f); x=trim(x); rms=np.sqrt(np.mean(x[np.abs(x)>0.02]**2)); x=x*(0.13/rms); x=np.tanh(x*1.05)/1.05
    n=os.path.basename(f)[:-4]; V[n]=x
    if '-b' not in sys.argv: enc(x,n,'40k')
def room(sec,k):
    n=int(R*sec); return rng.standard_normal(n)*np.exp(-np.arange(n)/R*k)
def bed(sec,layers,lo,hi,rv,gain):
    N=int(R*sec); y=np.zeros(N+R*12); ids=[i for i in V if len(V[i])>R*1.3 and not i.startswith(('a_','r_','pa'))]
    for l in range(layers):
        t=rng.integers(0,R*2)
        while t<N:
            x=V[ids[rng.integers(len(ids))]]; sp=rng.uniform(.9,1.12); x=np.interp(np.arange(0,len(x),sp),np.arange(len(x)),x)
            y[t:t+len(x)]+=x[:len(y)-t]*rng.uniform(.25,1); t+=len(x)+int(rng.uniform(.1,1.4)*R)
    y=y[:N+R*4]; y=fftconvolve(y,room(rv,5/rv))[:N+R*4]*.05+y*.12
    y=sosfilt(butter(2,[lo,hi],'band',fs=R,output='sos'),y)
    # cross-fade the end into the start so it loops
    f=R*3; a=np.sqrt(np.linspace(0,1,f)); z=y[:N].copy(); z[:f]=z[:f]*a+y[N:N+f]*a[::-1]; return z/np.sqrt(np.mean(z**2))*gain
enc(bed(26,14,220,2200,1.2,.075),'murmur','32k')
r=bed(28,20,200,3000,.8,.075)
for k in range(46): # glasses, forks and plates
    t=rng.integers(0,len(r)-R); f0=rng.choice([2600,3300,4100,5200,1900])*rng.uniform(.94,1.06); d=rng.uniform(9,30); T=np.arange(int(R*.4))/R
    r[t:t+len(T)]+=(np.sin(6.283*f0*T)+.5*np.sin(6.283*f0*2.31*T)*(f0*2.31<11000))*np.exp(-T*d)*rng.uniform(.01,.045)
enc(np.tanh(r),'restaurant','40k')
s=bed(20,26,300,3800,2.2,.05); n=rng.standard_normal(len(s)+R*3)
n=sosfilt(butter(2,[380,2400],'band',fs=R,output='sos'),n); L=len(s); f=R*3; a=np.sqrt(np.linspace(0,1,f)); z=n[:L].copy(); z[:f]=z[:f]*a+n[L:L+f]*a[::-1]
T=np.arange(L)/R; z*=.6+.25*np.sin(6.283*T/20*3)+.15*np.sin(6.283*T/20*7+1); enc(np.tanh(s+z/np.sqrt(np.mean(z**2))*.09),'stadium','40k')
