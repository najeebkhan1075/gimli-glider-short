# Lean-memory master: same voice/music(+3)/sfx(-6) stems and section/duck
# automation as mix.py, but float32 + chunked wav writing + ffmpeg limiter,
# because mix.py OOMs when several build-ahead agents share the VM.
import os, gc, json, wave
import numpy as np
import timeline as T
from dsp import SR, ns, dbg, read_wav
import mix as M

HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(HERE)
words=T.words(os.path.join(ROOT,"voice","words.json"))
v=M.load_voice().astype(np.float32)
m_raw=np.load(os.path.join(HERE,"_cache","music_raw.npy")).astype(np.float32)
dk=M.duck_db(M.speech_spans(words))
m_d=(m_raw*dbg(dk)[None,:].astype(np.float32)); del m_raw; gc.collect()
curve,gains=M.section_db(m_d, v)
curve=np.clip(curve,-16.0,0.0)  # never boost a near-silent section
m=(m_d*dbg(curve)[None,:].astype(np.float32)); del m_d; gc.collect()
end=ns(T.DUR-0.03); m[:,end:]*=np.linspace(1,0,M.N-end,dtype=np.float32)[None,:]
s=np.load(os.path.join(HERE,"_cache","sfx.npy")).astype(np.float32)
print("section gains", {k:round(float(x),2) for k,x in gains.items()}, flush=True)
def write24(path, chunks):
    with wave.open(path,"wb") as w:
        w.setnchannels(2); w.setsampwidth(3); w.setframerate(SR)
        for x in chunks:
            q=np.clip(np.round(x.T*8388607.0),-8388608,8388607).astype("<i4")
            w.writeframes(np.ascontiguousarray(q).view(np.uint8).reshape(-1,2,4)[:,:,:3].tobytes())
CH=SR*5
def gen(fn):
    for a in range(0,M.N,CH):
        b=min(M.N,a+CH); yield fn(a,b)
write24(os.path.join(HERE,"_premaster.wav"), gen(lambda a,b: v[:,a:b]+m[:,a:b]+s[:,a:b]))
write24(os.path.join(HERE,"stem_voice.wav"), gen(lambda a,b: v[:,a:b]*dbg(7.03)))
write24(os.path.join(HERE,"stem_music.wav"), gen(lambda a,b: m[:,a:b]*dbg(7.03)))
write24(os.path.join(HERE,"stem_sfx.wav"), gen(lambda a,b: s[:,a:b]*dbg(7.03)))
print("premaster + stems written", flush=True)
