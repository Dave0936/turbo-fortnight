// GLSL library. Everything is solid (3-D) noise in world space, so steep faces never stretch.
export const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DShadow;
#define PI 3.14159265
#define sat(x) clamp(x,0.,1.)
uniform vec3 uCam; uniform float uTime; uniform vec3 uSun; uniform vec3 uSunCol; uniform float uJit;
uniform vec3 uLamp; uniform vec3 uBeam; uniform float uBeamI; uniform sampler2D tEnv, tIrr;
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float h21(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float vn2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
const mat3 M3=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64); const mat2 M2=mat2(.8,.6,-.6,.8);
float fbm3(vec3 p){float a=.5*vn(p);p=M3*p*2.02;a+=.25*vn(p);p=M3*p*2.03;a+=.125*vn(p);return a/.875;}
/* detail fbm whose octaves fade out as they go sub-pixel (w = footprint in p units) */
float fbmA(vec3 p,float w){float s=0.,a=.5;for(int i=0;i<5;i++){float k=1.-smoothstep(.3,.9,w);if(k<=0.)break;s+=a*k*(vn(p)-.5);p=M3*p*2.11;w*=2.11;a*=.55;}return s;}
float fbm2(vec2 p,int o){float s=0.,a=.5,n=0.;for(int i=0;i<o;i++){s+=a*vn2(p);n+=a;p=M2*p*2.03+7.3;a*=.5;}return s/n;}
vec2 eq(vec3 d){return vec2(atan(d.z,d.x)/(2.*PI)+.5,acos(clamp(d.y,-1.,1.))/PI);}
vec3 env(vec3 d,float l){return textureLod(tEnv,eq(d),l).rgb;}
vec3 irr(vec3 n){return textureLod(tIrr,eq(n),0.).rgb;}
float hg(float c,float g){float k=1.+g*g-2.*g*c;return (1.-g*g)/(k*sqrt(k));}
`;

export const SKY = /* glsl */`
uniform vec3 uZenith,uHorizonFar,uHorizonSun,uPeach; uniform float uCloud;
float cloudMask(vec3 d,out float hi){ // broken altocumulus + low stratus bars, stretched towards the horizon
  float inv=1./(max(d.y,0.)+.10); vec2 p=d.xz*inv*vec2(1.0,1.0); p=mat2(.45,.893,-.893,.45)*p; p*=vec2(.8,1.7); p+=vec2(uTime*.004,0.);
  vec2 w=vec2(fbm2(p*.8+3.1,3),fbm2(p*.8+17.,3)); float n=fbm2(p*1.05+w*1.35,6)+.13*(fbm2(p*6.5+w*4.,4)-.5); float m=fbm2(p*.33+9.,3);
  float c=smoothstep(.50,.80,n+.34*(m-.5)); hi=smoothstep(.55,.95,n+.3*(m-.5));
  float az=atan(d.z,d.x); float s=fbm2(vec2(az*3.2,d.y*46.)+vec2(fbm2(vec2(az*6.,d.y*20.),3)*1.1,0.),5); float bar=smoothstep(.54,.74,s)*exp(-pow((d.y-.075)/.060,2.));
  c*=smoothstep(.03,.16,d.y); return max(c*.85,bar*.9);
}
vec3 skyGrad(vec3 d){ float e=max(d.y,0.); vec2 h=normalize(d.xz+1e-5),s=normalize(uSun.xz); float g=dot(h,s)*.5+.5; float g2=g*g;
  vec3 c=mix(uHorizonFar,uZenith,1.-exp(-e*3.6));
  c=mix(c,uPeach,exp(-e*6.0)*pow(g,2.3)*.78);
  c=mix(c,uHorizonSun,exp(-e*12.5)*pow(g,3.2)*.92);
  c+=uHorizonSun*(.55*exp(-e*20.)*pow(g,14.));
  float a=max(dot(d,uSun),0.); c+=uHorizonSun*(.30*pow(a,22.)+1.1*pow(a,220.));
  return c; }
vec3 sky(vec3 d){ vec3 c=skyGrad(d); if(d.y<-.02) return c; float hi; float m=cloudMask(d,hi)*uCloud;
  float a=max(dot(d,uSun),0.),g=dot(normalize(d.xz+1e-5),normalize(uSun.xz))*.5+.5; float low=exp(-max(d.y,0.)*3.2);
  vec3 dark=mix(vec3(.040,.052,.092),vec3(.125,.088,.105),pow(g,3.)*low); vec3 lit=mix(vec3(.085,.100,.150),mix(vec3(.34,.205,.19),vec3(1.35,.60,.24),low),pow(g,3.4));
  vec3 cc=mix(lit,dark,sat(hi*1.05+.12)); cc+=lit*pow(a,10.)*.6*(1.-hi); return mix(c,cc,sat(m)*.86); }
`;

export const LIGHT = /* glsl */`
uniform sampler2DShadow tShadow; uniform mat4 uShadowM; uniform vec4 uPts[6]; uniform vec3 uPtc[6]; uniform float uLampGlow;
float shadowAt(vec3 p){ vec4 s=uShadowM*vec4(p,1.); vec3 c=s.xyz*.5+.5; if(any(lessThan(c.xy,vec2(.002)))||any(greaterThan(c.xy,vec2(.998)))) return 1.; return texture(tShadow,vec3(c.xy,c.z-.0006)); }
float shadowS(vec3 p,vec2 seed){ // 4 rotated taps; accumulated sub-frames turn this into a wide smooth penumbra
  float a=6.2831*fract(h21(seed)+uJit*.618); vec3 t=normalize(cross(uSun,vec3(0,1,0))),b=cross(t,uSun); float s=0.;
  for(int i=0;i<4;i++){ float r=.55*sqrt((float(i)+.5)/4.); float th=a+float(i)*2.399; s+=shadowAt(p+t*cos(th)*r+b*sin(th)*r);} return s*.25; }
vec3 lampLight(vec3 P,vec3 N){ vec3 L=uLamp-P; float d2=dot(L,L); vec3 l=L*inversesqrt(d2); float nl=max(dot(N,l),0.)*.8+.2*max(l.y,0.); vec3 c=vec3(0);
  float a=dot(-l,uBeam),b=-a; float sp=smoothstep(.985,.9995,a)+.8*smoothstep(.985,.9995,b); c+=vec3(1.,.80,.52)*(sp*uBeamI*900.+uLampGlow*9.)*nl/(d2+30.);
  for(int i=0;i<6;i++){ vec3 q=uPts[i].xyz-P; float e=dot(q,q); if(e<900.){ vec3 m=q*inversesqrt(e); c+=uPtc[i]*(max(dot(N,m),0.)*.7+.3*max(m.y,0.))/(e+uPts[i].w);} } return c; }
vec3 shade(vec3 alb,vec3 N,vec3 P,vec3 V,float ao,float gloss,float spec,vec2 seed){
  float nl=dot(N,uSun); float sh=nl>-.05?shadowS(P+N*.12+uSun*.15,seed):0.; vec3 s=uSunCol*sh;
  vec3 c=alb*(irr(N)*ao*1.22+s*sat(nl)+lampLight(P,N)+uSunCol*.035*ao*(1.-.5*N.y));
  if(spec>0.){ vec3 H=normalize(uSun+V); float p=exp2(gloss*9.+1.); float f=spec+(1.-spec)*pow(1.-sat(dot(N,V)),5.); c+=s*min(sat(nl)*f*(p+2.)*.125*pow(sat(dot(N,H)),p),.22); c+=env(reflect(-V,N),6.-4.*gloss)*f*ao*gloss; }
  return c; }
`;
export const BUMP = /* glsl */`
/* screen-space bump from a scalar height (metres) */
vec3 bump(vec3 N,vec3 P,float h){ vec3 dx=dFdx(P),dy=dFdy(P); vec3 r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1); vec2 g=vec2(dFdx(h),dFdy(h)); g=clamp(g,-2.*length(dx),2.*length(dx)); vec3 s=sign(det)*(g.x*r1+g.y*r2); return normalize(abs(det)*N-s+N*1e-9); }
`;

/* ---- terrain colour model, shared by ground, boulders and grass roots ---- */
export const BIOME = /* glsl */`
vec3 grassCol(vec3 p,float ao){ float a=vn2(p.xz/27.),b=vn2(p.xz/6.3+9.),c=vn2(p.xz/1.7+3.); float dry=sat((a-.42)*1.6+(b-.5)*.9+(c-.5)*.35+.28);
  vec3 g=mix(vec3(.050,.074,.024),vec3(.112,.122,.044),b); g=mix(g,vec3(.215,.186,.100),dry*.58); g=mix(g,vec3(.092,.066,.046),smoothstep(.66,.86,vn2(p.xz/11.+31.))*.42); return g; }
// 3-D Voronoi (8-cell) -> x: edge distance, yzw: per-cell random
vec4 crackV(vec3 p){ vec3 i=floor(p-.5),f=p-i; float a=9.,b=9.; vec3 id=vec3(0); for(int k=0;k<8;k++){ vec3 o=vec3(k&1,(k>>1)&1,(k>>2)&1),c=i+o; vec3 h=fract(sin(vec3(dot(c,vec3(127.1,311.7,74.7)),dot(c,vec3(269.5,183.3,246.1)),dot(c,vec3(113.5,271.9,124.6))))*43758.5453); vec3 d=o+.5+(h-.5)*.9-f; float q=dot(d,d); if(q<a){b=a;a=q;id=h;} else if(q<b) b=q; } return vec4(sqrt(b)-sqrt(a),id); }
vec3 rockCol(vec3 p,vec3 N,float tone,float cav,float fw,out float h){
  float ys=p.y+.26*p.x+.14*p.z; float n=fbm3(p/7.),m=fbmA(p*.9,fw*.9); float d=fbmA(p*3.1,fw*3.1);
  vec3 q=vec3(p.x+.22*p.y,ys,p.z-.10*p.y)+(n-.5)*3.2+vec3(m,0.,-m)*1.1; float brk=smoothstep(.30,.70,vn(p/19.+3.7)); vec4 v=crackV(q*vec3(.30,.62,.30)),v2=crackV(q*vec3(1.25,2.7,1.25)+7.); float cm=smoothstep(.42,.72,vn(p*.33+5.));
  float band=vn(vec3(p.x*.03,ys*.62+n*1.2,p.z*.03)), band2=vn(vec3(p.x*.06,ys*2.6+n*1.5,p.z*.06));
  vec3 c=mix(vec3(.060,.060,.063),vec3(.200,.180,.158),sat(tone*.75+(band-.5)*.65+m*.8+(v.y-.5)*.30)); c=mix(c,vec3(.150,.098,.072),smoothstep(.55,.85,vn(p/13.+7.))*.45); c=mix(c,vec3(.125,.126,.130),smoothstep(.45,.75,vn(p/19.+3.))*.6);
  c*=.76+.48*band2; float k2=(1.-smoothstep(.3,1.1,fw*1.6))*mix(.25,1.,brk); float ck=mix(1.,smoothstep(-.03,.035+fw*.25,v.x),cm*.85)*mix(1.,smoothstep(-.05,.09,v2.x),k2*.45*(.3+.7*cm));
  c*=mix(.50,1.,ck)*mix(.36,1.10,cav)*(1.+(v.w-.5)*.30)*(1.+(v2.y-.5)*.34*k2); c*=(1.+d*1.0)*vec3(.94,1.,1.09); h=d*.13+m*.20-(1.-ck)*.11+(v.z-.5)*.10+(v2.z-.5)*.05*k2; return c; }
`;

export const TERRAIN_VS = /* glsl */`
in vec3 position; in vec3 normal; in vec4 attr; uniform mat4 viewMatrix,projectionMatrix; out vec3 vW,vN; out vec4 vA;
#ifdef BOULDER
in vec4 iA; in vec4 iB; mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,s,0,1,0,-s,0,c);} mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}
#endif
void main(){ vec3 p=position,n=normal; vA=attr;
#ifdef BOULDER
 mat3 R=ry(iB.x)*rx((iB.y-.5)*1.1); vec3 s=vec3(1.+.35*(iB.w-.5),.72+.3*iB.y,1.); p=R*(p*s)*iA.w+iA.xyz; n=normalize(R*(n/s)); vA=vec4(iB.z*(.45+.55*sat01(n.y*.5+.6)),.9,iB.w,1.);
#endif
 vW=p; vN=n; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`.replace('sat01(n.y*.5+.6)', 'clamp(n.y*.5+.6,0.,1.)');

export const TERRAIN_FS = /* glsl */`
uniform sampler2D tMask; uniform vec4 uMask; in vec3 vW,vN; in vec4 vA; out vec4 o;
void main(){ vec3 p=vW,N=normalize(vN),V=normalize(uCam-p); float ao=vA.x*vA.x*.25+vA.x*.75,cav=vA.y,tone=vA.z,R=vA.w; float fw=max(length(dFdx(p)),length(dFdy(p)));
  vec4 mk=texture(tMask,(p.xz-uMask.xy)/uMask.z); float pd=mk.r*3.2,bay=mk.g; float n1=fbm3(p/19.),n2=fbm3(p/2.9+5.); float s=N.y+(n2-.5)*.26+(n1-.5)*.16; float y=p.y;
#ifdef BOULDER
  bay=0.; pd=9.; s=N.y*.72+(n2-.5)*.5-.10*step(y,16.);
#endif
  float gW=smoothstep(.62,.78,s)*smoothstep(3.2,6.8,y+(n1-.5)*7.)*(1.-smoothstep(.5,.95,R)*(1.-smoothstep(.80,.93,s)));
  float hR,h=0.; vec3 c=rockCol(p,N,tone,cav,fw,hR); float gloss=.18,spec=.035;
  // lichen, algae, guano
  c=mix(c,vec3(.23,.17,.055),smoothstep(.66,.80,vn(p*.8+11.))*smoothstep(5.,9.,y)*smoothstep(26.,12.,y)*.5);
  c=mix(c,vec3(.050,.070,.022),smoothstep(.45,.75,s+.25*(n1-.3))*smoothstep(3.,8.,y)*.75);
  c=mix(c,vec3(.42,.41,.39),smoothstep(.60,.85,vn(vec3(p.x*.8,p.y*.10,p.z*.8)+21.))*smoothstep(.56,.72,vn(p/12.+2.))*smoothstep(8.,14.,y)*smoothstep(44.,26.,y)*(1.-s)*.55);
  float wet=1.-smoothstep(1.2,4.6,y+(n1-.5)*5.); c*=mix(1.,.34,wet); gloss=mix(gloss,.62,wet); spec=mix(spec,.05,wet); h=hR*(1.-.65*wet);
#ifndef BOULDER
  // beach: wet dark sand + pebbles low, paler dry sand above
  float sW=bay*(1.-smoothstep(5.2,7.6,y+(n1-.5)*3.))*smoothstep(.55,.80,N.y+(n2-.5)*.15)*(1.-R*.6); if(sW>.01){ float pb=fbmA(p*4.2,fw*4.2),pc=vn(p*2.6); float peb=smoothstep(.45,.62,fbm3(p/5.+3.)+.12*(y-2.)); vec3 sc=mix(vec3(.225,.165,.105),vec3(.135,.120,.110)*(.55+pc),peb)*(1.+pb*(.5+peb)); float w2=1.-smoothstep(.5,2.3,y+(n1-.5)*1.4); sc*=mix(1.,.36,w2); c=mix(c,sc,sW); h=mix(h,pb*.10*(.4+peb),sW); gloss=mix(gloss,mix(.12,.80,w2),sW); spec=mix(spec,.04,sW);}
  // turf
  if(gW>.01){ vec3 g=grassCol(p,ao); float t=fbmA(p*vec3(3.4,2.,3.4),fw*3.4),t2=fbmA(p*.8,fw*.8); g*=(1.+t*1.5+t2*1.1); g=mix(g,vec3(.165,.120,.075)*(1.+t),smoothstep(1.05,.45,pd+(n2-.5)*.9)*.92); c=mix(c,g,gW); h=mix(h,t*.20+t2*.28,gW); gloss*=1.-gW; spec*=1.-gW;
    // flagstone yard round the tower
    vec2 q=p.xz-vec2(2.2,2.6); float yd=smoothstep(9.2,7.6,length(q*vec2(.82,1.15))+(n2-.5)*3.2); if(yd>.01){ vec2 f=p.xz*1.05+vec2(0,.37*floor(p.x*1.05)); vec2 id=floor(f),fr=abs(fract(f)-.5); float j=smoothstep(.49,.43,max(fr.x,fr.y)); vec3 st=vec3(.19,.175,.155)*(.65+.6*h21(id))*(1.+t); c=mix(c,mix(g*.8,st,j),yd); h=mix(h,j*.04+t*.05,yd);} }
#endif
  N=bump(N,p,h*(1.-smoothstep(.15,.9,fw)*.5)); N=normalize(N+vec3(uSun.x,.0,uSun.z)*.34*gW);
  o=vec4(shade(c,N,p,V,ao*mix(1.,cav*.6+.4,1.-gW),gloss,spec,gl_FragCoord.xy),1.); }`;

export const GRASS_VS = /* glsl */`
in vec3 position; in vec4 iA; in vec4 iB; uniform mat4 viewMatrix,projectionMatrix; uniform float uFar; out vec3 vC,vW; out float vT;
void main(){ float t=position.y; float cs=cos(iB.x),sn=sin(iB.x); vec3 p=position; p.xz=mat2(cs,sn,-sn,cs)*p.xz; float d=distance(iA.xyz,uCam); float k=1.-smoothstep(uFar*.7,uFar,d); p*=iA.w*k*vec3(1.25,1.,1.25);
  float g=vn2(iA.xz*.06-uTime*vec2(1.1,.45))-.35+.30*sin(uTime*3.1+iA.x*.8+iA.z*.5+iB.y*3.); p.xz+=vec2(.86,.36)*g*t*t*iA.w*.62; vec3 w=iA.xyz+p; vW=w; vT=t; vec3 c=grassCol(iA.xyz,1.); c*=.72+.65*iB.y; c=mix(c*.42,c*1.42,t); vC=c*(.35+.65*iB.z); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
export const GRASS_FS = /* glsl */`
in vec3 vC,vW; in float vT; out vec4 o; void main(){ vec3 N=normalize(vec3(uSun.x*.35,1.,uSun.z*.35)); float sh=shadowS(vW+uSun*.2,gl_FragCoord.xy); vec3 V=normalize(uCam-vW); float tr=pow(sat(dot(-V,uSun)),3.)*1.2; vec3 c=vC*(irr(vec3(0,1,0))+uSunCol*sh*(.36+.45*vT+tr)+lampLight(vW,vec3(0,1,0))); o=vec4(c,1.); }`;

export const SHRUB_VS = /* glsl */`
in vec3 position; in vec3 normal; in float leaf; in vec4 iA; in vec4 iB; uniform mat4 viewMatrix,projectionMatrix; out vec3 vW,vN,vC;
void main(){ float cs=cos(iB.x),sn=sin(iB.x); mat2 r=mat2(cs,sn,-sn,cs); vec3 p=position,n=normal; p.xz=r*p.xz; n.xz=r*n.xz; p*=iA.w*vec3(1.25,.85,1.25); p.x+=.03*sin(uTime*2.6+iA.x+p.y*3.)*p.y; vW=iA.xyz+p; vN=n;
  float k=vn2(iA.xz/14.+5.); vec3 c=mix(vec3(.020,.036,.012),vec3(.050,.062,.020),leaf); c=mix(c,vec3(.085,.042,.040),smoothstep(.55,.8,k)*.65); c*=.45+.85*sat(position.y*.9+.15); vC=c; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
export const SHRUB_FS = /* glsl */`
in vec3 vW,vN,vC; out vec4 o; void main(){ vec3 N=normalize(vN); vec3 V=normalize(uCam-vW); o=vec4(shade(vC,N,vW,V,.8,0.,0.,gl_FragCoord.xy),1.); }`;

/* ---- buildings: PAT selects a procedural finish ---- */
export const BUILD_VS = /* glsl */`
in vec3 position; in vec3 normal; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vW,vN,vL,vNL; void main(){ vL=position; vNL=normal; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const BUILD_FS = /* glsl */`
uniform vec3 uCol; uniform vec3 uEmit; uniform float uGloss; in vec3 vW,vN,vL,vNL; out vec4 o;
void main(){ vec3 N=normalize(vN),V=normalize(uCam-vW); if(dot(N,V)<0.) N=-N; vec3 c=uCol; float h=0.,ao=1.,gl=uGloss,sp=.04; vec3 e=uEmit; float fw=length(fwidth(vL));
#if PAT==1  // painted masonry tower with weathering, red band
  float a=atan(vL.z,vL.x); float r=length(vL.xz); vec2 q=vec2(a*r/.95,vL.y/.42); q.x+=.5*floor(q.y); vec2 f=abs(fract(q)-.5); float j=smoothstep(.5,.44,f.x)*smoothstep(.5,.40,f.y); float st=vn(vec3(a*9.,vL.y*.35,3.)),st2=fbm3(vL*1.3);
  c=mix(vec3(.62,.60,.56),vec3(.70,.69,.66),st2); float red=smoothstep(8.18,8.22,vL.y)*smoothstep(12.42,12.38,vL.y); c=mix(c,vec3(.31,.026,.024)*(.82+.36*st2),red);
  c*=.82+.18*j+.0; c=mix(c,c*vec3(.62,.52,.42),smoothstep(.55,.85,st)*smoothstep(10.,17.6,vL.y)*.55); c=mix(c,c*vec3(.55,.56,.50),smoothstep(2.4,.2,vL.y+st2*1.5)*.6); c=mix(c,vec3(.30,.26,.22),smoothstep(.70,.78,fbm3(vL*2.4+7.))*.7); h=j*.018+st2*.02; ao=.55+.45*smoothstep(0.,2.5,vL.y); ao*=.65+.35*smoothstep(17.6,15.6,vL.y);
#elif PAT==2 // rubble stone wall
  vec2 q=abs(vNL.x)>.6?vL.zy:vL.xy; if(abs(vNL.y)>.7) q=vL.xz; vec2 g=q/vec2(.52,.27); float row=floor(g.y); g.x+=h21(vec2(row,3.))*7.; g.x+=.25*sin(g.x*2.1+row); vec2 id=floor(g),f=abs(fract(g)-.5); float k=h21(id); float j=smoothstep(.5,.40,f.x)*smoothstep(.5,.36,f.y); float d=fbmA(vL*7.,fw*7.); vec3 s=mix(vec3(.16,.135,.11),vec3(.30,.25,.19),k); s=mix(s,vec3(.20,.19,.18),step(.7,fract(k*7.3))); c=mix(vec3(.17,.155,.135),s*(1.+d),j)*uCol; h=j*.035*(.6+k)+d*.03; ao=.5+.5*smoothstep(0.,1.1,vL.y);
#elif PAT==3 // slate roof
  vec2 q=vec2(abs(vNL.x)>.35?vL.z:vL.x,vL.y*1.5)/vec2(.34,.26); q.x+=.5*floor(q.y); vec2 id=floor(q),f=fract(q); float k=h21(id); c=mix(vec3(.055,.058,.068),vec3(.115,.108,.112),k); c=mix(c,vec3(.17,.115,.045),smoothstep(.62,.8,fbm3(vL*1.4))*.45); c*=.55+.45*smoothstep(0.,.18,f.y)*smoothstep(.0,.06,min(f.x,1.-f.x)); h=(1.-f.y)*.03; gl=.45;
#elif PAT==4 // white wash
  float d=fbm3(vL*1.6); c=uCol*(.80+.28*d); c=mix(c,c*vec3(.55,.55,.48),smoothstep(1.,.0,vL.y+d*.6)*.6); h=d*.02;
#elif PAT==5 // metal with rust bloom
  float d=fbm3(vL*3.1+3.); c=mix(uCol,vec3(.20,.085,.035),smoothstep(.56,.74,d)*.55); h=d*.01; 
#elif PAT==6 // warm window: panes, curtains, glow falloff
  vec2 q=vec2(abs(vNL.x)>.5?vL.z:vL.x,vL.y); e*=.55+.65*vn2(q*3.)+.25*smoothstep(-.2,.6,fract(q.y)); sp=.06; gl=.8;
#elif PAT==7 // weathered timber
  vec2 q=abs(vNL.x)>.6?vL.zy:vL.xy; float k=h21(vec2(floor(q.x/.16),1.)); float d=vn(vec3(q.x*30.,q.y*2.2,2.)); c=uCol*(.6+.5*k+.35*d); c*=smoothstep(0.,.10,fract(q.x/.16)); 
#endif
  if(h!=0.) N=bump(N,vW,h*(1.-smoothstep(.05,.4,fw)));
  o=vec4(shade(c,N,vW,V,ao,gl,sp,gl_FragCoord.xy)+e,1.); }`;
export const GLASS_FS = /* glsl */`
in vec3 vW,vN,vL,vNL; out vec4 o; void main(){ vec3 N=normalize(vN),V=normalize(uCam-vW); if(dot(N,V)<0.)N=-N; float f=.05+.95*pow(1.-sat(dot(N,V)),5.); vec3 c=env(reflect(-V,N),1.5)*f; c+=vec3(1.,.66,.30)*.10*uLampGlow; o=vec4(c,f*.8+.05); }`;
/* Fresnel lens: prism rings catch the core; brightness explodes when a bullseye faces the camera */
export const LENS_FS = /* glsl */`
in vec3 vW,vN,vL,vNL; out vec4 o; void main(){ vec3 V=normalize(uCam-vW),N=normalize(vN); vec3 tc=normalize(uCam-uLamp); float b=max(dot(tc,uBeam),.85*dot(tc,-uBeam)); float face=pow(sat(b),260.),halo=pow(sat(b),14.); float ring=.55+.45*sin(vL.y*42.); float ctr=exp(-pow(length(vW-uLamp-tc*dot(vW-uLamp,tc))/.55,2.)); vec3 c=vec3(1.,.70,.34)*(2.2*ring+9.*ctr)*uLampGlow; c+=vec3(1.,.84,.58)*(halo*14.+face*120.)*ctr*uBeamI; o=vec4(c,1.); }`;

export const OCEAN_VS = /* glsl */`
in vec2 position; uniform mat4 viewMatrix,projectionMatrix; uniform sampler2D tD0,tD1; uniform vec3 uTile; uniform vec4 uGrid; uniform vec2 uYaw; uniform sampler2D tShore; uniform vec4 uShore; uniform vec2 uFwd; out vec3 vW; out vec2 vP; out float vH;
void main(){ float r=uGrid.x*exp(position.x*uGrid.y); float a=position.y*uGrid.z; vec2 d=vec2(uFwd.x*cos(a)-uFwd.y*sin(a),uFwd.x*sin(a)+uFwd.y*cos(a)); vec2 x=uCam.xz+d*r; float sp=r*uGrid.w; float l0=log2(max(sp/(uTile.x/256.),1.)),l1=log2(max(sp/(uTile.y/256.),1.));
  vec2 su=(x-uShore.xy)/uShore.z; vec4 s=textureLod(tShore,su,0.); float in0=step(0.,min(min(su.x,su.y),min(1.-su.x,1.-su.y))); float sd=mix(200.,s.x,in0),bay=mix(0.,s.y,in0); float k=mix(mix(.55,.16,bay),1.,smoothstep(0.,38.,sd));
  vec3 D=textureLod(tD0,x/uTile.x,l0).xyz+textureLod(tD1,x/uTile.y,l1).xyz; D*=k;
  // shoaling breakers rolling into the bays, surge on the rocks
  float ph=sd*.42+uTime*1.55+2.*vn2(x*.035); float w=smoothstep(1.,7.,sd)*smoothstep(40.,16.,sd); D.y+=bay*w*.85*pow(.5+.5*sin(ph),3.); D.y+=(1.-bay)*smoothstep(26.,0.,sd)*.42*sin(uTime*1.1+sd*.16+4.*vn2(x*.03));
  D.xz*=smoothstep(0.,12.,sd); vec3 w3=vec3(x.x+D.x,D.y,x.y+D.z); float R=6.371e6; w3.y-=r*r/(2.*R)*.0; vW=w3; vP=x; vH=D.y; gl_Position=projectionMatrix*viewMatrix*vec4(w3,1.); }`;
export const OCEAN_FS = /* glsl */`
uniform sampler2D tS0,tS1,tS2,tD0,tD1,tFoam,tShore,tTop; uniform vec3 uTile; uniform vec4 uShore,uTop; uniform float uFoam; in vec3 vW; in vec2 vP; in float vH; out vec4 o;
void main(){ vec3 V=uCam-vW; float dist=length(V); V/=dist; vec2 x=vP; vec2 su=(x-uShore.xy)/uShore.z; vec4 s=texture(tShore,su); float in0=step(0.,min(min(su.x,su.y),min(1.-su.x,1.-su.y))); float sd=mix(200.,s.x,in0),bay=mix(0.,s.y,in0); float k=mix(mix(.6,.3,bay),1.,smoothstep(0.,38.,sd));
  vec4 a=texture(tS0,x/uTile.x),b=texture(tS1,x/uTile.y),c3=texture(tS2,x/uTile.z+uTime*.01); vec2 sl=(a.xy+b.xy)*k+c3.xy*.9; float var=max(a.z-dot(a.xy,a.xy),0.)+max(b.z-dot(b.xy,b.xy),0.)+max(c3.z-dot(c3.xy,c3.xy),0.); var=sat(var);
  float gust=fbm2(x/170.+uTime*.01,3); sl*=.72+.62*gust; vec3 N=normalize(vec3(-sl.x,1.,-sl.y)); float nv=max(dot(N,V),.012);
  // rough-surface Fresnel (Bruneton-style)
  float sg=sqrt(var*.5+.0009); float F=.02+.98*pow(1.-nv,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5)); F=min(F,.92);
  vec3 Rf=reflect(-V,N); Rf.y=abs(Rf.y)+sg*.55; Rf=normalize(Rf); vec3 refl=env(Rf,2.2+sg*9.);
  // the island itself darkens nearby reflections
  if(sd<150.){ float occ=0.,t=2.5; for(int i=0;i<6;i++){ vec3 q=vW+Rf*t; vec2 u=(q.xz-uTop.xy)/uTop.zw; float hh=textureLod(tTop,u,0.).r; occ=max(occ,smoothstep(-1.,3.,hh-q.y)); t*=2.1; } refl=mix(refl,irr(vec3(-Rf.x,.1,-Rf.z))*vec3(.10,.088,.075),occ*.9); }
  float sh=shadowS(vW+vec3(0,.3,0),gl_FragCoord.xy); vec3 up=irr(vec3(0,1,0));
  // body colour: deep teal, brighter through thin crests and shallows
  float shallow=exp(-max(sd,0.)/mix(5.,16.,bay)); vec3 body=vec3(.007,.030,.038)+vec3(.012,.075,.066)*sat(vH*.35+.25)*.55; body=mix(body,vec3(.045,.125,.105),shallow*.75); body=mix(body,vec3(.16,.125,.085),bay*exp(-max(sd,0.)/2.6)*.8);
  float sss=pow(sat(dot(-V,uSun)*.5+.5),4.)*sat(vH*.6+.1); vec3 col=body*(up*3.2+uSunCol*sh*.5)+vec3(.02,.13,.10)*uSunCol*sss*sh*.7; col=mix(col,refl,F);
  // sun glitter
  vec3 H=normalize(uSun+V); float m2=sg*sg*1.6+.0022; float ch=max(H.y*N.y+dot(H.xz,N.xz),1e-3),t2=(1.-ch*ch)/(ch*ch); float D=exp(-t2/m2)/(PI*m2*ch*ch*ch*ch); float Fh=.02+.98*pow(1.-sat(dot(H,V)),5.); { float gl=Fh*D*.25/max(nv,.09); col+=uSunCol*vec3(1.,.86,.70)*sh*(gl/(1.+gl*.42))*.62; } col+=lampLight(vW,N)*.03;
  // ---- foam: advected lace, thresholded by where water is breaking ----
  float n=fbm2(x*.055+vec2(uTime*.03,0.),3),nf=vn2(x*.45-uTime*.12); vec2 adv=vec2(.10,.05)*uTime+sl*.35; vec4 f0=texture(tFoam,x/17.+adv*.05),f1=texture(tFoam,x.yx/6.1-adv*.09+.37); float far=smoothstep(60.,190.,dist); vec4 f2=texture(tFoam,x/43.+adv*.03+.61); float lace=mix(f0.r*.62+f1.g*.38,f2.r*.55+f0.r*.45,far*.8);
  float J=texture(tD1,x/uTile.y).a*.55+texture(tD0,x/uTile.x).a*.45; float cap=smoothstep(.86,.44,J)*smoothstep(.28,.62,gust+.35*(n-.5))*k;
  float e=sd+(n-.5)*7.; float surge=.5+.5*sin(uTime*1.1+sd*.16+4.*vn2(x*.03)); float collar=smoothstep(11.+5.*surge,.3,e)*1.0+.62*smoothstep(58.,4.,e)*smoothstep(.38,.70,n+.25*(surge-.5));
  float ph=sd*.42+uTime*1.55+2.*vn2(x*.035); float cr=pow(.5+.5*sin(ph-.55),5.); float band=cr*smoothstep(30.,14.,sd)*smoothstep(.30,.60,nf*.5+n*.6); collar=mix(collar,max(band*1.05,smoothstep(3.4,.2,sd+.8*sin(uTime*.8+n*9.))*.9),bay*.9);
  float amt=sat(max(collar,cap)*uFoam)*in0+(1.-in0)*cap*uFoam; float foam=smoothstep(1.-amt,1.-amt+.34,lace*.92+.08*amt)*smoothstep(0.,.12,amt); float soft=amt*amt*.35; foam=sat(foam+soft*sat(amt*1.4-.4)); foam*=1.-smoothstep(500.,2200.,dist)*.6;
  vec3 fN=normalize(vec3(-sl.x*1.2+(f1.b-.5)*.7,1.,-sl.y*1.2+(f0.b-.5)*.7)); vec3 fc=vec3(.80,.83,.84)*(irr(fN)*1.0+uSunCol*sh*sat(dot(fN,uSun)+.16)+lampLight(vW,fN)); col=mix(col,fc,foam*.93);
  o=vec4(col,1.); }`;

export const SPRITE_VS = /* glsl */`
in vec2 position; in vec4 iA; in vec4 iB; uniform mat4 viewMatrix,projectionMatrix; out vec2 vU; out vec4 vB; out vec3 vW; void main(){ vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); float c=cos(iB.y),s=sin(iB.y); vec2 q=mat2(c,s,-s,c)*position; vW=iA.xyz+(r*q.x+u*q.y)*iA.w; vU=position; vB=iB; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
export const SPRITE_FS = /* glsl */`
uniform sampler2D tFoam; in vec2 vU; in vec4 vB; in vec3 vW; out vec4 o; void main(){ float r=length(vU); if(r>1.) discard; vec4 n=texture(tFoam,vU*.16+vB.zz*vec2(3.7,1.9)); vec4 n2=texture(tFoam,vU*.42+vB.zz*vec2(1.3,5.1)); float nn=n.b*.45+n2.b*.35+n2.g*.35; float d=pow(1.-r,1.35)*smoothstep(.42+.30*vB.w,1.0,nn+.32*(1.-r)); float a=d*vB.x; if(a<.004) discard; float ph=.35+.65*pow(sat(dot(normalize(vW-uCam),uSun)*.5+.5),3.)*2.; float sh=shadowAt(vW+uSun*1.5); vec3 c=vec3(.82)*(irr(vec3(0,1,0))*.95+uSunCol*sh*ph*.55+lampLight(vW,vec3(0,1,0))); o=vec4(c*a,a); }`;
export const BIRD_VS = /* glsl */`
in vec3 position; in vec4 iA; in vec4 iB; uniform mat4 viewMatrix,projectionMatrix; out float vK; void main(){ vec3 p=position; float f=sin(uTime*iB.z+iB.y*20.)*.55*iB.w+.22; float ax=abs(p.x); p.y+=ax*f-.18*ax*ax; float c=cos(iB.x),s=sin(iB.x); p.xz=mat2(c,s,-s,c)*p.xz; vK=ax; gl_Position=projectionMatrix*viewMatrix*vec4(iA.xyz+p*iA.w,1.); }`;
export const BIRD_FS = /* glsl */`in float vK; out vec4 o; void main(){ vec3 c=mix(vec3(.55),vec3(.16,.17,.19),smoothstep(.25,.95,vK)); o=vec4(c*(irr(vec3(0,1,0))+uSunCol*.35),1.); }`;

export const FSQ_VS = `out vec2 vU; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); vU=p; gl_Position=vec4(p*2.-1.,1.,1.); }`;
export const SKY_FS = /* glsl */`uniform mat4 uInvVP; in vec2 vU; out vec4 o; void main(){ vec4 f=uInvVP*vec4(vU*2.-1.,1.,1.); vec3 d=normalize(f.xyz/f.w-uCam); d.y=max(d.y,-.004); o=vec4(sky(d),1.); }`;
export const ENV_FS = /* glsl */`in vec2 vU; out vec4 o; void main(){ float a=(vU.x-.5)*2.*PI,t=vU.y*PI; vec3 d=vec3(cos(a)*sin(t),cos(t),sin(a)*sin(t)); vec3 c=d.y>-.01?sky(vec3(d.x,max(d.y,0.),d.z)):vec3(0); if(d.y<=0.){ vec3 h=skyGrad(normalize(vec3(d.x,.12,d.z))); c=mix(h,h*vec3(.10,.13,.15)+vec3(.004,.010,.014),smoothstep(0.,.10,-d.y)); } o=vec4(min(c,vec3(6.)),1.); }`;
export const IRR_FS = /* glsl */`in vec2 vU; out vec4 o; void main(){ float a=(vU.x-.5)*2.*PI,t=vU.y*PI; vec3 n=vec3(cos(a)*sin(t),cos(t),sin(a)*sin(t)); vec3 u=normalize(cross(n,abs(n.y)<.9?vec3(0,1,0):vec3(1,0,0))),v=cross(n,u); vec3 s=vec3(0); const int K=220; for(int i=0;i<K;i++){ float x=(float(i)+.5)/float(K),r=sqrt(x),p=float(i)*2.39996; vec3 d=normalize(u*r*cos(p)+v*r*sin(p)+n*sqrt(1.-x)); s+=env(d,3.); } o=vec4(s/float(K),1.); }`;

/* ---- volumetrics: aerial haze + drifting coastal fog bank + twin beam cones ---- */
export const FOG_FS = /* glsl */`
uniform sampler2D tCol; uniform highp sampler2D tDepth; uniform mat4 uInvVP; uniform vec4 uFogA; uniform vec4 uFogB; uniform vec3 uHazeCol; in vec2 vU; out vec4 o;
float fogNoise(vec3 p){ p+=vec3(uTime*1.9,-uTime*.25,uTime*.7); float w=vn(p/61.); float a=vn(p/33.+w*1.6),b=vn(p*vec3(1.,1.6,1.)/12.5+a*1.3),c=vn(p*vec3(1.,1.5,1.)/5.1); return a*.52+b*.32+c*.16; }
float coast(vec3 p){ vec2 q=(p.xz-vec2(66.,14.))/vec2(172.,190.); float r=length(q); float d=(r-1.02)*178.; float west=smoothstep(.10,-.70,q.x)*smoothstep(1.35,.55,q.y)+.35*smoothstep(-.4,-1.,q.y); return exp(-d*d/(d>0.?6400.:1300.))*mix(.13,1.25,sat(west)); }
float dens(vec3 p){ float y=max(p.y,0.); float n=fogNoise(p); float b=exp(-y/uFogA.y)*smoothstep(uFogB.x,uFogB.x+.30,n)*coast(p); float rr=length(p.xz-vec2(66.,14.)); b+=.34*exp(-y/8.)*smoothstep(235.,360.,rr)*smoothstep(.46,.78,vn(vec3(p.xz/125.+uTime*.01,2.)))*smoothstep(.30,.62,n); return uFogA.x*b; }
void main(){ vec3 c=texture(tCol,vU).rgb; float z=texture(tDepth,vU).r; vec4 f=uInvVP*vec4(vU*2.-1.,z*2.-1.,1.); vec3 P=f.xyz/f.w; vec3 rd=P-uCam; float t=length(rd); rd/=t; bool isSky=z>=.99999; if(isSky) t=9000.; float j=fract(h21(gl_FragCoord.xy)+uJit*.6180339);
  // analytic exponential-height haze that melts the sea into the horizon
  float H=uFogA.w,k=abs(rd.y)<1e-4?1e-4:rd.y; float od=uFogA.z*exp(-uCam.y/H)*(1.-exp(-t*k/H))*H/k; float T=isSky?1.:exp(-od); vec3 hz=env(normalize(vec3(rd.x,.030,rd.z)),4.5); float hs=hg(dot(rd,uSun),.70)*.028; c=mix(hz*uHazeCol+uSunCol*hs*.25,c,T);
  // fog bank march
  float t0=0.,t1=min(t,620.),top=uFogA.y*3.4; if(uCam.y>top){ if(rd.y<0.) t0=(top-uCam.y)/rd.y; else t0=1e9; } else if(rd.y>0.) t1=min(t1,(top-uCam.y)/rd.y); if(rd.y<0.) t1=min(t1,(-1.-uCam.y)/rd.y);
  if(t1>t0){ const int N=13; float tr=1.; vec3 s=vec3(0); float dt=(t1-t0)/float(N); vec3 am=irr(vec3(0,1,0))*.88+irr(-rd)*.30; float ph=hg(dot(rd,uSun),.50)*.16+.10; for(int i=0;i<N;i++){ vec3 p=uCam+rd*(t0+(float(i)+j)*dt); float d=dens(p); if(d>1e-5){ float a=1.-exp(-d*dt); float sh=shadowAt(p); vec3 l=am*(.62+.38*sat(p.y/uFogA.y))+uSunCol*sh*ph; vec3 q=uLamp-p; l+=vec3(1.,.72,.42)*uLampGlow*5./(dot(q,q)+60.); s+=tr*a*l; tr*=1.-a; } } c=c*tr+s; }
  // twin beam: gaussian soft-edged cones, integrated along the view ray, denser where fog drifts through
  vec3 bs=vec3(0); float tn=uFogB.y; for(int b=0;b<2;b++){ vec3 D=b==0?uBeam:-uBeam; float wB=b==0?1.:.78; float back=.85/tn; vec3 co=uCam-(uLamp-D*back); float kk=1.+(2.1*tn)*(2.1*tn); float dd=dot(rd,D),dc=dot(co,D); float A=1.-kk*dd*dd,B=dot(co,rd)-kk*dc*dd,C=dot(co,co)-kk*dc*dc; float q=B*B-A*C; if(q<0.&&A>0.) continue; float a0,a1; bool ins=C<0.&&dc>0.; if(A>0.){ q=sqrt(max(q,0.)); a0=(-B-q)/A; a1=(-B+q)/A; } else { q=sqrt(max(q,0.)); float r1=(-B-q)/A,r2=(-B+q)/A; float lo=min(r1,r2),hi=max(r1,r2); if(dd>0.){ a0=hi; a1=1200.; if(ins) a0=0.; } else { a0=0.; a1=lo; } }
    a0=max(a0,0.); a1=min(a1,min(t,1200.)); if(a1<=a0) continue; float s0=dot(uCam+rd*((a0+a1)*.5)-uLamp,D); if(A>0.&&s0<-1.) continue; a1=min(a1,a0+620.); const int M=12; float I=0.,LN=a1-a0; bool rv=dd<0.; for(int i=0;i<M;i++){ float x=(float(i)+j)/float(M); float dt=2.*x*LN/float(M); x*=x; vec3 p=uCam+rd*(rv?a1-x*LN:a0+x*LN); vec3 l=p-uLamp; float s=dot(l,D); if(s<1.2) continue; float r=length(l-D*s),R=.85+s*tn; float g=exp(-3.4*r*r/(R*R))+.10*exp(-.80*r*r/(R*R)); float n=fogNoise(p*1.15+11.); I+=g/(R*R+2.6)*exp(-s/uFogB.z)*(.72+.62*smoothstep(.30,.74,n))*dt; }
    float ph=hg(dot(D,-rd),.62)*.55+.55; bs+=vec3(1.,.86,.64)*I*wB*min(ph,5.5); }
  c+=bs*uBeamI*uFogB.w; o=vec4(min(c,vec3(60.)),1.); }`;

export const ACC_FS = `uniform sampler2D tA,tB; uniform float uW; in vec2 vU; out vec4 o; void main(){ o=vec4(texture(tA,vU).rgb+min(texture(tB,vU).rgb,vec3(24.))*uW,1.); }`;
export const DOWN_FS = `uniform sampler2D tA; uniform vec2 uPx; uniform float uFirst; in vec2 vU; out vec4 o; void main(){ vec3 s=vec3(0); float w=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ float k=(x==0?2.:1.)*(y==0?2.:1.); vec3 c=texture(tA,vU+vec2(x,y)*uPx).rgb; if(uFirst>.5) k/=1.+.10*max(c.r,max(c.g,c.b)); s+=c*k; w+=k; } o=vec4(s/w,1.); }`;
export const UP_FS = `uniform sampler2D tA,tB; uniform vec2 uPx; uniform float uMix; in vec2 vU; out vec4 o; void main(){ vec3 s=vec3(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ float k=(x==0?2.:1.)*(y==0?2.:1.)/16.; s+=k*texture(tB,vU+vec2(x,y)*uPx).rgb; } o=vec4(mix(texture(tA,vU).rgb,s,uMix),1.); }`;
export const FINAL_FS = /* glsl */`
uniform sampler2D tA,tB,tStreak; uniform vec4 uPost; uniform vec2 uRes; uniform float uFrame; uniform vec3 uFlare; in vec2 vU; out vec4 o;
float hh(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 aces(vec3 x){ const mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.); }
void main(){ vec3 c=texture(tA,vU).rgb,b=texture(tB,vU).rgb; c=mix(c,b,uPost.y); vec2 q=vU-uFlare.xy; q.x*=uRes.x/uRes.y; float r=length(q); c+=vec3(1.,.72,.40)*uFlare.z*(.10*exp(-abs(q.y)*150.)*exp(-abs(q.x)*3.2)+.055*exp(-r*7.));
  c*=uPost.x; vec2 v=vU-.5; c*=1.-uPost.z*smoothstep(.12,.62,dot(v,v)*1.5); c=aces(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.10); c=mix(c,c*vec3(.955,1.0,1.055),(1.-smoothstep(0.,.42,l))*.8); c=mix(c,c*vec3(1.03,1.,.965),smoothstep(.35,.9,l)); c=pow(max(c,0.),vec3(1./2.2)); c+=(hh(gl_FragCoord.xy+uFrame*17.3)+hh(gl_FragCoord.yx+uFrame*9.1+71.)-1.)*uPost.w; o=vec4(c,1.); }`;
