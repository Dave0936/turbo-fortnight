// Derive Besselian elements for 2027-08-02 from astronomy-engine and fit cubic polynomials.
import { createRequire } from 'module';
const require = createRequire(process.env.DEPS ? process.env.DEPS + '/' : import.meta.url);
const A = require('astronomy-engine');
export const RE=6378.137, AU=149597870.7, K1=0.272281, K2=0.272281, RSUN=696000/RE;
const D=Math.PI/180; export const DT=69.2;
function wrap(a){a%=360;return a<0?a+360:a}
// instantaneous elements at UT Date (true equator & equinox of date)
export function inst(ut){
  // Earth-rotation clock is UT; ephemerides run on TT = UT + DT (IERS-era value, not the library's old model)
  const tu=A.MakeTime(ut);
  const t=A.AstroTime.FromTerrestrialTime(tu.ut+DT/86400);
  // geocentric apparent, equator of date. aberration: apply to sun(light time+aberr)
  const rot=A.Rotation_EQJ_EQD(t);
  const g=(b,ab)=>{const v=A.GeoVector(b,t,ab);const r=A.RotateVector(rot,v);return [r.x*AU/RE,r.y*AU/RE,r.z*AU/RE]};
  const S=g(A.Body.Sun,true), M=g(A.Body.Moon,true);
  const G=[S[0]-M[0],S[1]-M[1],S[2]-M[2]]; const gl=Math.hypot(...G);
  const a=Math.atan2(G[1],G[0]), d=Math.asin(G[2]/gl);
  const am=Math.atan2(M[1],M[0]), rm=Math.hypot(...M), dm=Math.asin(M[2]/rm);
  const x=rm*Math.cos(dm)*Math.sin(am-a);
  const y=rm*(Math.sin(dm)*Math.cos(d)-Math.cos(dm)*Math.sin(d)*Math.cos(am-a));
  const z=rm*(Math.sin(dm)*Math.sin(d)+Math.cos(dm)*Math.cos(d)*Math.cos(am-a));
  const sf1=(RSUN+K1)/gl, sf2=(RSUN-K1)/gl;
  const tf1=Math.tan(Math.asin(sf1)), tf2=Math.tan(Math.asin(sf2));
  const c1=z+K1/sf1, c2=z-K1/sf2;
  const gast=A.SiderealTime(tu)*15;
  const mu=wrap(gast-a/D);
  return {x,y,d:d/D,mu,l1:c1*tf1,l2:c2*tf2,tf1,tf2};
}
function polyfit(xs,ys,n){const m=n+1;const M=[...Array(m)].map(()=>Array(m+1).fill(0));for(let k=0;k<xs.length;k++)for(let i=0;i<m;i++){for(let j=0;j<m;j++)M[i][j]+=xs[k]**(i+j);M[i][m]+=ys[k]*xs[k]**i}
 for(let i=0;i<m;i++){let p=i;for(let r=i+1;r<m;r++)if(Math.abs(M[r][i])>Math.abs(M[p][i]))p=r;[M[i],M[p]]=[M[p],M[i]];for(let r=0;r<m;r++)if(r!==i){const f=M[r][i]/M[i][i];for(let c=i;c<=m;c++)M[r][c]-=f*M[i][c]}}
 return M.map((r,i)=>r[m]/r[i])}
export function fit(t0){ // t0: Date, UT hours offset
  const xs=[],o={x:[],y:[],d:[],mu:[],l1:[],l2:[]};let tf1,tf2,mu0;
  for(let h=-3.2;h<=3.2001;h+=0.2){const e=inst(new Date(t0.getTime()+h*3600e3));xs.push(h);for(const k in o){let v=e[k];if(k==='mu'){const exp=15*h; if(mu0===undefined)mu0=v-exp; while(v-exp-mu0>180)v-=360; while(v-exp-mu0<-180)v+=360;}o[k].push(v)}}
  const e=inst(t0);
  const r={};for(const k in o)r[k]=polyfit(xs,o[k],k==='x'||k==='y'?3:2);
  while(r.mu[0]>180)r.mu[0]-=360; while(r.mu[0]<-180)r.mu[0]+=360;
  r.tf1=e.tf1;r.tf2=e.tf2;return r}
