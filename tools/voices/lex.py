import re,sys
sys.path.insert(0,'.'); from lines import L,LANG
import espeakng_loader
from phonemizer.backend.espeak.wrapper import EspeakWrapper
EspeakWrapper.set_library(espeakng_loader.get_library_path()); EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
from phonemizer.backend import EspeakBackend
K='dl/kokoro-multi-lang-v1_0/'; tok={l.rsplit(' ',1)[0] for l in open(K+'tokens.txt',encoding='utf8').read().split('\n') if l}
M=[('eɪ','A'),('aɪ','I'),('aʊ','W'),('əʊ','Q'),('ɔɪ','Y'),('dʒ','ʤ'),('tʃ','ʧ'),('ɐ','ə'),('g','ɡ'),('r','ɹ'),('e','ɛ')]
def split(p,en):
    p=p.strip().replace(' ','').replace('-','')
    if en:
        for a,b in M: p=p.replace(a,b)
    return ' '.join(c for c in p if c in tok)
hand={'maddox':"m ˈ a d ə k s",'forza':"f ˈ ɔ ː t s ə",'vauclair':"v ˌ Q k l ˈ ɛ ː",'lysandre':"l i ː z ˈ ɑ ː n d ɹ ə",'sainte':"s ˌ æ n t",'dévote':"d ə v ˈ ɒ t",'au':"Q",'revoir':"ɹ ə v w ˈ ɑ ː",'le':"l ə"}
lx={l.split(' ',1)[0].lower() for l in open(K+'lexicon-gb-en.txt',encoding='utf8')}
b=EspeakBackend('en-gb',with_stress=True); out=[]
words=lambda x: re.findall(r"[^\W\d_]+(?:'[^\W\d_]+)*",x)
W=sorted({w for i,(v,s,x) in L.items() if i not in LANG for w in words(x)})
for w in W:
    l=w.lower()
    if l in hand: out.append((l,hand[l])); out.append((w,hand[l]))
    elif l not in lx: q=split(b.phonemize([w])[0],True); out.append((l,q)); out.append((w,q))
base=open(K+'lexicon-gb-en.txt',encoding='utf8').read(); drop={a for a,_ in out}
open('lex-en.txt','w',encoding='utf8').write('\n'.join(f'{a} {q}' for a,q in dict(out).items())+'\n'+'\n'.join(l for l in base.split('\n') if l.split(' ',1)[0] not in drop))
print([(a,q) for a,q in out][:70:2])
for lg,ec in (('fr','fr-fr'),('it','it'),('es','es')):
    e=EspeakBackend(ec,with_stress=True); ws=sorted({w for i,x in L.items() if LANG.get(i)==lg for w in words(x[2])}); o={}
    for w in ws: q=split(e.phonemize([w])[0],False); o[w]=q; o[w.lower()]=q
    open(f'lex-{lg}.txt','w',encoding='utf8').write('\n'.join(f'{a} {q}' for a,q in o.items() if q)+'\n')
print(open('lex-fr.txt').read()[:200])
