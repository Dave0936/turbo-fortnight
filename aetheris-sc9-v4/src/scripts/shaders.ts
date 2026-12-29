/** Full-screen triangle, shared by every pass. */
export const VERT = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;

/** Lightness, and its square for the local contrast step. */
export const LIGHT = `#version 300 es
precision highp float; uniform sampler2D uA; uniform vec2 uSize; out vec4 o;
void main(){ vec2 uv=gl_FragCoord.xy/uSize; vec3 c=pow(texture(uA,uv).rgb,vec3(2.2));
  float l=1.16*pow(dot(c,vec3(.2126,.7152,.0722)),1./3.)-.16; l=clamp(l,0.,1.); o=vec4(l,l*l,0.,1.); }`;

export const BLUR = `#version 300 es
precision highp float; uniform sampler2D uA; uniform vec2 uSize,uStep; uniform float uSigma; out vec4 o;
void main(){ vec2 uv=gl_FragCoord.xy/uSize; vec4 s=vec4(0.); float n=0.; int r=int(ceil(uSigma*2.5));
  for(int i=-r;i<=r;i++){ float w=exp(-.5*float(i*i)/(uSigma*uSigma)); s+=texture(uA,uv+uStep*float(i)/uSize)*w; n+=w; } o=s/n; }`;

/** What an engraver would do by eye: open up the shadows, keep edges, drop the grain. */
export const TONE = `#version 300 es
precision highp float; uniform sampler2D uA,uB; uniform vec2 uSize,uRange; out vec4 o;
void main(){ vec2 uv=gl_FragCoord.xy/uSize,px=1./uSize; float c=texture(uA,uv).r,s=0.,n=0.,a=0.,an=0.,b=0.,bn=0.;
  for(int y=-4;y<=4;y++)for(int x=-4;x<=4;x++){ float v=texture(uA,uv+vec2(x,y)*px).r,d=float(x*x+y*y);
    float w=exp(-d/6.)*exp(-(v-c)*(v-c)/.006); s+=v*w; n+=w; float p=exp(-d/2.),q=exp(-d/13.5); a+=v*p; an+=p; b+=v*q; bn+=q; }
  float g=s/n; vec2 m=texture(uB,uv).rg; float sd=sqrt(max(m.g-m.r*m.r,0.))+.05;
  float local=clamp(.5+(g-m.r)/sd*.24,0.,1.), whole=pow(clamp((g-uRange.x)/(uRange.y-uRange.x),0.,1.),.62);
  float t=.5*local+.5*whole+clamp((a/an-b/bn)*6.,-.45,.25); o=vec4(clamp(t,0.,1.),0.,0.,1.); }`;

export const PACK = `#version 300 es
precision highp float; uniform sampler2D uA,uB; uniform vec2 uSize; out vec4 o;
void main(){ vec2 uv=gl_FragCoord.xy/uSize; o=vec4(texture(uA,uv).r,texture(uB,uv).r,0.,1.); }`;

/**
 * The press. Everything is one family of lines: thin on the bare sheet, swollen where a photograph or a
 * letter is dark, and pushed sideways by its relief. When a plate develops, the lines widen until they
 * touch and take the colours of the photograph.
 */
export const PRESS = `#version 300 es
precision highp float; precision highp int;
uniform float uDeep,uSpill,uDpr,uH,uPitch,uRelief,uSpin,uAmp,uT,uIn,uGround; uniform vec2 uOrg,uDir,uC,uR,uGrid;
uniform int uMode,uFront,uClears; uniform bool uPlate,uNeg,uWords;
uniform vec4 uField,uBox,uClip,uFeather,uClear[14],uWordBox,uSign; uniform vec3 uLens,uPaper,uInk,uTint[4];
uniform sampler2D uPhoto,uTone,uWord; out vec4 o;
const float TAU=6.2831853; float scale=1.;
float rnd(float n){ return fract(sin(n*127.1+11.7)*43758.5453); }
float line(float q,float g,float w){ float d=abs(fract(q+.5)-.5); return mix(min(clamp((w*.5-d)/max(g,1e-4)+.5,0.,1.),w/max(g,1e-4)),min(w,1.),smoothstep(.45,.95,g)); }
/* A line that gains a neighbour wherever the spacing opens up, so the tone stays even. */
float ruled(float q,float g,float w){ float l=max(0.,-log2(max(g/scale*uDpr*uPitch,1e-3))),f=floor(l),r=smoothstep(.15,.85,l-f),k=exp2(f);
  return max(line(q*k,g*k,w*(1.-.5*r)),line(q*k*2.,g*k*2.,w*r)); }
/* A rosette: rings with lobes. The second family mirrors the first, which weaves them. */
vec2 rosette(vec2 d,vec4 s){ float r=length(d),h=atan(d.y,d.x),e=s.y*r*cos(s.x*h+s.w)+s.z*r*cos(s.x*3.*h-s.w); return vec2(r+e,r-e); }
void main(){
  vec2 p=vec2(gl_FragCoord.x,uH-gl_FragCoord.y)/uDpr+uOrg,pp=p; bool lens=false; float ring=0.,zoom=1.;
  if(uPlate&&uLens.z>1.){ float d=distance(p,uLens.xy); ring=1.-smoothstep(1.,2.,abs(d-uLens.z)); if(d<uLens.z){ lens=true; zoom=.5; pp=uLens.xy+(p-uLens.xy)*zoom; } }
  vec2 s=vec2(0.),q=pp-uC,disc=vec2(1.); float own=0.;
  vec2 cross2=vec2(uDir.x*.47-uDir.y*.88,uDir.x*.88+uDir.y*.47);
  if(uMode==0) s=vec2(dot(pp,uDir),dot(pp,cross2));
  else if(uMode==1){ float k=dot(q/uR,q/uR); s=vec2(q.x*(k+.42)/(k+1.42),pp.y*.88+pp.x*.47); }
  else if(uMode==2) s=vec2(length(q),dot(pp,vec2(.6,.8)));
  else if(uMode==3) s=rosette(q,vec4(6.,uAmp,0.,uSpin));
  else { vec2 cell=(p-uField.xy)/uField.zw*uGrid,id=floor(cell),size=uField.zw/uGrid; vec2 d=(fract(cell)-.5)*size; float n=id.y*uGrid.x+id.x+1.,lobes=3.+floor(rnd(n)*11.); own=uSign.x>0.?0.:n;
    /* Few lobes cut deep, many lobes stay shallow. The outline is the last contour, so every one has its own silhouette. */
    vec4 k=uSign.x>0.?uSign:vec4(lobes,(.33-.021*lobes)*(.75+.45*rnd(n+40.)),.07*(rnd(n+80.)-.35),rnd(n+9.)*TAU+uSpin*(mod(n,2.)*2.-1.));
    float R=min(size.x,size.y)*.48*(1.-k.y-abs(k.z)),I=R*(uSign.x>0.?.16:.08+.3*rnd(n+21.)); s=rosette(d,k);
    disc=(1.-smoothstep(vec2(R-1.),vec2(R),s))*smoothstep(vec2(I),vec2(I+1.),s); if(own>0.) s*=.8+.5*rnd(n+3.); }
  s/=uPitch; scale=zoom; float ga=length(vec2(dFdx(s.x),dFdy(s.x))),gb=length(vec2(dFdx(s.y),dFdy(s.y)));
  vec2 f=clamp((p-uField.xy)/uField.zw,0.,1.); vec3 tint=mix(mix(uTint[0],uTint[1],f.x),mix(uTint[2],uTint[3],f.x),f.y);
  if(own>0.){ int i=int(rnd(own+60.)*4.),j=(i+1)&3; tint=mix(uTint[i],uTint[j],smoothstep(.1,.9,fract((p.y-uField.y)/uField.w*uGrid.y))); }
  float open=1.; for(int i=0;i<uClears;i++){ vec4 c=uClear[i]; vec2 d=abs(p-c.xy)-c.zw; open=min(open,smoothstep(4.,40.,length(max(d,0.))+min(max(d.x,d.y),0.))); }
  float w=uGround*open,hatch=0.,rel=0.,e=0.,t=0.; vec3 ink=tint,sheet=uPaper,ph=vec3(0.);
  if(uPlate){
    vec2 uv=(pp-uBox.xy)/uBox.zw; vec2 z=texture(uTone,uv).rg; ph=texture(uPhoto,uv).rgb; t=uT;
    if(uFront==1) t=smoothstep(0.,.012,uT*1.012-uv.x); if(uFront==2) t=smoothstep(0.,.16,uT*1.3-distance(p,uC)/length(uBox.zw)*1.25);
    if(lens) t=t>.5?0.:1.;
    vec4 b=vec4(p.y-uClip.y,uClip.x+uClip.z-p.x,uClip.y+uClip.w-p.y,p.x-uClip.x); vec4 h=smoothstep(vec4(0.),max(uFeather,vec4(.01)),b);
    e=uIn*mix(h.x*h.y*h.z*h.w,1.,t);
    float dark=uNeg?z.r*z.r:1.-z.r; float body=.05+.82*pow(dark,1.15);
    w=mix(w,body,e); hatch=clamp((dark-.5)*1.5,0.,.62)*e; rel=z.g*uIn; ink=mix(tint,uInk,e*uDeep);
  }
  /* The sheet feels the plate: lines outside it keep the shape of its edge and settle with distance. */
  else if(uSpill>0.){ vec2 c=clamp(p,uClip.xy,uClip.xy+uClip.zw); float d=distance(p,c); rel=textureLod(uTone,(c-uBox.xy)/uBox.zw,1.+min(d/22.,5.)).g*uSpill*exp(-d*d/19000.); }
  if(uWords){ vec2 uv=(p-uWordBox.xy)/uWordBox.zw; vec2 l=texture(uWord,uv).rg; w=mix(w,.86,l.r); hatch*=1.-l.r; rel=mix(rel,l.g*.62,max(l.r,l.g)*uIn); ink=mix(ink,uInk,max(l.r,smoothstep(.02,.3,l.g))); t*=1.-l.r; }
  float a=ruled(s.x+rel*uRelief,ga,mix(w*disc.x,1.3,t)); float c=a;
  if(hatch>0.) c=max(c,ruled(s.y+rel*uRelief*.6,gb,mix(hatch,1.3,t)));
  if(!uPlate&&uMode>=3) c=max(c,ruled(s.y+rel*uRelief,gb,w*disc.y));
  if(uPlate&&uMode==3) c=max(c,ruled(s.y+rel*uRelief,gb,mix(w*.55,1.3,t)));
  vec3 col=mix(mix(sheet,ph,smoothstep(.45,1.,t)),mix(ink,ph,smoothstep(0.,.55,t)),c);
  o=vec4(mix(col,uInk,ring),1.);
}`;
