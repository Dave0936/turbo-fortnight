#!/usr/bin/env python3
"""12 s stereo sound design for the flythrough.
usage: python3 tools/mix_audio.py SFX_DIR OUT.wav     (needs numpy, scipy, ffmpeg)
SFX_DIR holds the six library sounds: cliff, wind, gulls, whoosh, horn, drone (.mp3)."""
import subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve

# ── all the timing and level choices ───────────────────────────────────────
CONFIG = dict(
    seconds=12.0, sr=48000, target_lufs=-16.0, ceiling_db=-1.5, fade_in=0.5, fade_out=1.3, air=.45,
    surf=dict(at=11.5, lufs=-19.0,          # the clip's big crash (16.5 s) lands at 5.0 s, foot of the cliff
              env=[(0,-3),(2,-2),(4,0),(5,1),(6,-2),(7,-6),(8,-9),(10,-12),(12,-13)]),
    surf_wide=dict(at=32.4, lufs=-23.0,     # second stretch, channels swapped: crash at 1.8 s, passing the sea stack
              env=[(0,-2),(1.8,0),(4,-1),(6,-4),(8,-8),(12,-11)]),
    altitude=[(0,0),(4,.05),(6,.45),(8,.85),(12,1)],                       # 0 at sea level … 1 up at the lantern
    wind=dict(at=52.5, lufs=-22.0,          # gust peaks at 8.5 s as the camera tops the cliff
              env=[(0,-10),(3,-8),(5,-4),(7,-1),(8.5,-1.5),(10,-1),(12,-2)]),
    gulls=dict(at=9.7, lufs=-28.5, env=[(0,-8),(2.5,-1),(5,0),(8,-3),(12,-7)]),
    drone=dict(at=96.0, lufs=-31.0, env=[(0,-9),(4,-4),(8,0),(12,0)]),
    horn=dict(clip=(22.4,26.6), start=9.9, lufs=-39.0, pan=.55),            # far-off ship, mostly echo
    beam=[(2.6,-31.0),(6.3,-28.5),(9.6,-26.0)],                             # seconds the beam crosses the lens, LUFS
    beam_peak=1.3,                                                          # where the whoosh clip itself peaks
)
C = CONFIG; SR = C['sr']; N = int(C['seconds']*SR); T = np.arange(N)/SR; D, OUT = sys.argv[1:3]

def load(n):
    r = subprocess.run(['ffmpeg','-v','error','-i',f'{D}/{n}.mp3','-ac','2','-ar',str(SR),'-f','f32le','-'], capture_output=True, check=True).stdout
    return np.frombuffer(r, np.float32).reshape(-1, 2).astype(float)
def filt(x, kind, hz, order=2): return sosfilt(butter(order, hz, kind, fs=SR, output='sos'), x, axis=0)
def lufs(x):                                      # BS.1770 K-weighting with the absolute + relative gates
    f0,G,Q = 1681.974450955533,3.999843853973347,.7071752369554196; K=np.tan(np.pi*f0/SR); Vh=10**(G/20); Vb=Vh**.4996667741545416; a0=1+K/Q+K*K
    s1=[(Vh+Vb*K/Q+K*K)/a0, 2*(K*K-Vh)/a0, (Vh-Vb*K/Q+K*K)/a0, 1, 2*(K*K-1)/a0, (1-K/Q+K*K)/a0]
    f0,Q = 38.13547087602444,.5003270373238773; K=np.tan(np.pi*f0/SR); a0=1+K/Q+K*K; s2=[1,-2,1,1,2*(K*K-1)/a0,(1-K/Q+K*K)/a0]
    p = (sosfilt(np.array([s1,s2]), x, axis=0)**2).sum(1); w=int(.4*SR); h=int(.1*SR); c=np.r_[0,np.cumsum(p)]
    b = np.array([(c[i+w]-c[i])/w for i in range(0, max(1,len(p)-w), h)]); L=lambda v: -.691+10*np.log10(v+1e-12)
    b = b[L(b)>-70]; b = b[L(b)>L(b.mean())-10] if len(b) else np.array([1e-12]); return L(b.mean())
def level(x, target): return x*10**((target-lufs(x))/20)
def env(keys): t,d = zip(*keys); return 10**(np.interp(T, t, d)/20)[:,None]
def cut(x, at): return x[int(at*SR):int(at*SR)+N]
def pan(x, p):                                    # equal power, p in −1…1, scalar or per sample
    a = (np.asarray(p)+1)*np.pi/4; m = x.mean(1); return np.stack([m*np.cos(a), m*np.sin(a)], 1)*np.sqrt(2)
rng = np.random.default_rng(7)
def space(x, secs, wet, lp):                      # soft open-air tail
    n=int(secs*SR); ir=filt(rng.standard_normal((n,2))*np.exp(-6*np.arange(n)/n)[:,None],'lowpass',lp); ir/=np.sqrt((ir**2).sum(0))
    y=np.stack([fftconvolve(x[:,c],ir[:,c])[:len(x)] for c in (0,1)],1); return x*(1-wet)+y*wet

alt = np.interp(T, *zip(*C['altitude']))[:,None]; bus = {}
def surf(k, swap=False):                          # surf loses its top end with height, like the real thing
    q=C[k]; x=level(filt(cut(cliff,q['at']),'highpass',35),q['lufs']); x=x[:,::-1] if swap else x
    return (x*(1-alt)+filt(x,'lowpass',1400)*alt)*env(q['env'])
cliff = load('cliff'); bus['surf']=surf('surf'); bus['surf_wide']=surf('surf_wide',True)
q=C['wind'];  bus['wind']=level(filt(cut(load('wind'),q['at']),'highpass',120,4),q['lufs'])*env(q['env'])
q=C['gulls']; bus['gulls']=space(level(filt(cut(load('gulls'),q['at']),'highpass',850,4),q['lufs']),1.6,.35,5000)*env(q['env'])
q=C['drone']; bus['drone']=level(filt(cut(load('drone'),q['at']),'lowpass',900),q['lufs'])*env(q['env'])
q=C['horn'];  h=load('horn')[int(q['clip'][0]*SR):int(q['clip'][1]*SR)]; f=np.minimum(1,np.minimum(np.arange(len(h)),np.arange(len(h))[::-1])/(.5*SR))[:,None]
x=np.zeros((N,2)); s=int(q['start']*SR); m=min(N-s,len(h)); x[s:s+m]=(h*f)[:m]; bus['horn']=space(level(pan(filt(x,'lowpass',700),q['pan']),q['lufs']),2.4,.6,900)
w=load('whoosh'); bus['beam']=np.zeros((N,2))
for t,l in C['beam']:                             # beam sweeps left → right across the lens
    x=np.zeros((N,2)); s=int((t-C['beam_peak'])*SR); a=max(0,-s); s=max(0,s); m=min(N-s,len(w)-a); x[s:s+m]=w[a:a+m]
    bus['beam']+=level(pan(x, .6*np.tanh((T-t)*1.4)), l)

mix=sum(bus.values()); mix+=C['air']*filt(mix,'highpass',2500); mix-=mix.mean(0)
fade=np.sin(np.pi/2*np.clip(T/C['fade_in'],0,1))*np.sin(np.pi/2*np.clip((C['seconds']-T)/C['fade_out'],0,1)); mix*=fade[:,None]
top=10**(C['ceiling_db']/20)
def limit(x):                                     # look-ahead limiter: windowed minimum gain, smoothed
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    g=np.minimum(1, top/np.maximum(abs(x).max(1),1e-9)); k=int(.008*SR)
    return x*uniform_filter1d(minimum_filter1d(g,2*k+1),k)[:,None]
for _ in range(4): mix=mix*10**((C['target_lufs']-lufs(mix))/20)
mix=limit(mix); mix=limit(mix*10**((C['target_lufs']-lufs(mix))/20))
for k,b in bus.items(): print(f'{k:10s}', ' '.join('%4d'%(20*np.log10(np.sqrt((b[i*SR:(i+1)*SR]**2).mean())+1e-6)) for i in range(int(C['seconds']))))
print('mix       ', ' '.join('%4d'%(20*np.log10(np.sqrt((mix[i*SR:(i+1)*SR]**2).mean())+1e-6)) for i in range(int(C['seconds']))), ' LUFS %.2f peak %.2f dB'%(lufs(mix),20*np.log10(abs(mix).max())))
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-c:a','pcm_s24le',OUT], input=mix.astype(np.float32).tobytes(), check=True)
