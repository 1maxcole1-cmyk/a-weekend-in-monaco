import sherpa_onnx,soundfile as sf,sys,os,time
sys.path.insert(0,'voice'); from lines import L,V,LANG
K='tools/voices/dl/kokoro-multi-lang-v1_0/'; O='tools/voices/wav/'; os.makedirs(O,exist_ok=True)
E={}
def eng(l):
    if l not in E:
        E[l]=sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(model=K+'model.onnx',voices=K+'voices.bin',tokens=K+'tokens.txt',data_dir=K+'espeak-ng-data',dict_dir=K+'dict',lexicon=f'tools/voices/lex-{l}.txt,'+K+'lexicon-zh.txt'),num_threads=2,provider='cpu')))
    return E[l]
only=sys.argv[1:]; t=time.time(); n=0
for l in ('en','fr','it','es'):
    for i,(v,s,x) in L.items():
        if LANG.get(i,'en')!=l or (only and i not in only) or (not only and os.path.exists(O+i+'.wav')): continue
        a=eng(l).generate(x,sid=V[v],speed=s); sf.write(O+i+'.wav',a.samples,a.sample_rate); n+=1; print(i,round(len(a.samples)/a.sample_rate,2),round(time.time()-t),flush=True)
    E.clear()
