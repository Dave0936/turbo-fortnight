// Tessendorf-style spectral ocean evaluated on the CPU (deterministic in t), uploaded as half-float tiles.
import * as THREE from 'three';
const N = 256, LOG = 8;
const cosT = new Float64Array(N/2), sinT = new Float64Array(N/2), rev = new Uint16Array(N);
for (let i = 0; i < N/2; i++) { cosT[i] = Math.cos(2*Math.PI*i/N); sinT[i] = Math.sin(2*Math.PI*i/N); }
for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < LOG; b++) r |= ((i>>b)&1) << (LOG-1-b); rev[i] = r; }
const tr = new Float64Array(N), ti = new Float64Array(N);
function fft1(re, im, off, st) {
  for (let i = 0; i < N; i++) { const j = off + rev[i]*st; tr[i] = re[j]; ti[i] = im[j]; }
  for (let s = 1; s <= LOG; s++) { const m = 1<<s, h = m>>1, step = N/m; for (let k = 0; k < N; k += m) for (let j = 0; j < h; j++) {
    const c = cosT[j*step], d = sinT[j*step], a = k+j, b = a+h, xr = tr[b]*c - ti[b]*d, xi = tr[b]*d + ti[b]*c; tr[b] = tr[a]-xr; ti[b] = ti[a]-xi; tr[a] += xr; ti[a] += xi; } }
  for (let i = 0; i < N; i++) { re[off+i*st] = tr[i]; im[off+i*st] = ti[i]; }
}
const fft2 = (re, im) => { for (let y = 0; y < N; y++) fft1(re, im, y*N, 1); for (let x = 0; x < N; x++) fft1(re, im, x, N); };
function gauss(r) { const u = Math.max(1e-9, r()), v = r(); return Math.sqrt(-2*Math.log(u))*Math.cos(6.2831853*v); }
export class Ocean {
  constructor(cfg) {
    this.cfg = cfg; let s = 20011; const r = () => (s = (s*16807)%2147483647)/2147483647;
    const wd = (cfg.windFromDeg + 180) * Math.PI/180, wx = Math.sin(wd), wz = -Math.cos(wd);       // travel direction
    const Lw = cfg.windSpeed**2/9.81, g = 9.81; const cut = [0, 2*Math.PI/8.5, 2*Math.PI/1.5, 1e9];
    this.casc = cfg.tiles.map((L, c) => { const k0 = new Float64Array(N*N*2), om = new Float64Array(N*N), kx = new Float64Array(N*N), kz = new Float64Array(N*N); let v = 0; const dk = 2*Math.PI/L;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = j*N+i, a = (i<N/2?i:i-N)*dk, b = (j<N/2?j:j-N)*dk, k = Math.hypot(a,b); kx[o]=a; kz[o]=b; om[o]=Math.sqrt(g*k); const gr=gauss(r), gi=gauss(r); if (k<1e-6||k<cut[c]||k>=cut[c+1]) continue;
        const cs = (a*wx+b*wz)/k; let P = Math.exp(-1/((k*Lw)**2))/k**4 * (.12 + .88*cs*cs) * (cs<0?.12:1) * Math.exp(-((k*.012)**2)) * (k>1?Math.pow(k,cfg.choppyBoost):1); const amp = Math.sqrt(P*dk*dk/2); k0[o*2]=gr*amp; k0[o*2+1]=gi*amp; v += (gr*gr+gi*gi)*amp*amp*2; }
      const mk = () => { const t = new THREE.DataTexture(new Uint16Array(N*N*4), N, N, THREE.RGBAFormat, THREE.HalfFloatType); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; t.generateMipmaps=true; t.colorSpace=THREE.NoColorSpace; return t; };
      return { L, k0, om, kx, kz, v, disp: mk(), slope: mk() }; });
    const tot = this.casc.reduce((a,c)=>a+c.v,0); this.scale = (cfg.height/4)/Math.sqrt(tot);
    this.F = [0,1,2].map(()=>[new Float64Array(N*N),new Float64Array(N*N)]);
  }
  update(t) {
    const T = t*this.cfg.speed + 40, sc = this.scale, hf = THREE.DataUtils.toHalfFloat, chop = this.cfg.choppiness;
    for (const c of this.casc) { const [A,B,C] = this.F;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o=j*N+i, m=((N-j)%N)*N+(N-i)%N, w=c.om[o]*T, cw=Math.cos(w), sw=Math.sin(w), a=c.k0[o*2],b=c.k0[o*2+1],p=c.k0[m*2],q=-c.k0[m*2+1];
        // h(k,t) = h0 e^{-iwt} + conj(h0(-k)) e^{iwt}   (waves travel along +k)
        const hr=(a*cw+b*sw+p*cw-q*sw)*sc, hi=(-a*sw+b*cw+p*sw+q*cw)*sc, kx=c.kx[o],kz=c.kz[o],k=Math.hypot(kx,kz)||1;
        const dxr=hi*kx/k, dxi=-hr*kx/k, dzr=hi*kz/k, dzi=-hr*kz/k, sxr=-hi*kx, sxi=hr*kx, szr=-hi*kz, szi=hr*kz;
        A[0][o]=hr-dxi*chop; A[1][o]=hi+dxr*chop; B[0][o]=dzr*chop-sxi; B[1][o]=dzi*chop+sxr; C[0][o]=szr; C[1][o]=szi; }
      fft2(...A); fft2(...B); fft2(...C); const D=c.disp.image.data, S=c.slope.image.data, inv=N/c.L*.5;
      for (let j=0;j<N;j++) for (let i=0;i<N;i++) { const o=j*N+i, ip=j*N+((i+1)&255), im=j*N+((i-1)&255), jp=((j+1)&255)*N+i, jm=((j-1)&255)*N+i;
        const jxx=1-(A[1][ip]-A[1][im])*inv, jzz=1-(B[0][jp]-B[0][jm])*inv, jxz=(A[1][jp]-A[1][jm])*inv, J=jxx*jzz-jxz*jxz;
        D[o*4]=hf(-A[1][o]); D[o*4+1]=hf(A[0][o]); D[o*4+2]=hf(-B[0][o]); D[o*4+3]=hf(J); S[o*4]=hf(B[1][o]); S[o*4+1]=hf(C[0][o]); S[o*4+2]=hf(B[1][o]**2+C[0][o]**2); S[o*4+3]=hf(1); }
      c.disp.needsUpdate=true; c.slope.needsUpdate=true; }
  }
}
