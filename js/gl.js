/* The renderer: WebGL2, real light. HDR picture, soft sun shadows, court lamps, skin, cloth, bloom and film tone. */
(function (BP) {
'use strict';
const { clamp } = BP.U;
const mat = BP.mat = {
  persp(fy, asp, n, f) { const t = 1 / Math.tan(fy / 2), d = 1 / (n - f); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * d, -1, 0, 0, 2 * f * n * d, 0]); },
  ortho(l, r, b, t, n, f) { return new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]); },
  look(e, c, u = [0, 1, 0]) {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2], l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
    let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx; l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
  },
  mul(a, b, o = new Float32Array(16)) { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  id() { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
  project(m, x, y, z) { const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5, .5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5, w]; }
};
BP.rgb = h => { if (h[0] === 'r') return h.match(/[\d.]+/g).slice(0, 3).map(v => v / 255); const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
/* a screen colour as light */
BP.lin = (h, k = 1) => BP.rgb(h).map(v => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4) * k);

const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;
`;
/* light shared by everything */
const LIGHT = `
uniform sampler2DShadow uSh;uniform mat4 uLP;uniform vec3 uSun,uSunC,uSkyA,uGndA,uFogC,uEye;uniform vec4 uFogR;uniform vec4 uLa[4];uniform vec3 uLc[4];uniform float uLdr;
float sun(vec3 p,float nl){vec4 q=uLP*vec4(p,1.);vec3 s=q.xyz*.5+.5;if(s.x<.001||s.x>.999||s.y<.001||s.y>.999||s.z>1.)return 1.;s.z-=.0011+.0016*(1.-nl);float r=0.;const float e=1.35/2048.;
r+=texture(uSh,s+vec3(e,e*.35,0));r+=texture(uSh,s+vec3(-e*.35,e,0));r+=texture(uSh,s+vec3(-e,-e*.35,0));r+=texture(uSh,s+vec3(e*.35,-e,0));return r*.25;}
vec3 amb(vec3 n){float k=n.y*.5+.5;return mix(uGndA,uSkyA,k*k*(3.-2.*k));}
vec3 env(vec3 r,float g){float w=.12+g*.8;return mix(uGndA*.8,uSkyA*1.25,smoothstep(-w,w,r.y));}
float ggx(float nh,float a){a*=a;float d=nh*nh*(a-1.)+1.;return a/(3.1416*d*d);}
float vis(float nv,float nl,float a){return .5/(mix(2.*nl*nv,nl+nv,a)+1e-4);}
vec3 fogged(vec3 c){float d=length(vP-uEye);float f=1.-exp(-max(0.,d-uFogR.x)*uFogR.y);f*=clamp(1.-(vP.y-uFogR.z)*uFogR.w,0.,1.);return mix(c,uFogC,f);}
vec3 film(vec3 x){x*=.72;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec4 show(vec3 c,float a){if(uLdr>0.)return vec4(pow(film(c),vec3(1./2.2)),a);return vec4(c,a);}
`;
const SRC = {
  /* walls, poles, seats, ground */
  world: [`${HEAD}
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aU;layout(location=3)in vec4 aC;
uniform mat4 uVP,uM;out vec3 vN,vP;out vec2 vU;out vec4 vC;
void main(){vec4 p=uM*vec4(aP,1.);vP=p.xyz;vN=mat3(uM)*aN;vU=aU;vC=aC;gl_Position=uVP*p;}`,
  `${HEAD}in vec3 vN,vP;in vec2 vU;in vec4 vC;${LIGHT}
uniform sampler2D uT,uN;uniform vec4 uMat;uniform float uCut,uGlow,uLit;uniform vec3 uTint;out vec4 o;
void main(){vec4 t=texture(uT,vU);if(uCut>0.){float w=max(length(dFdx(vU)),length(dFdy(vU)));if(t.a<uCut)discard;}
vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 b=t.rgb*vC.rgb*vC.rgb*uTint;float rough=uMat.x,ao=1.;
if(uMat.z>0.){vec2 q=abs(n.y)>.6?vP.xz:abs(n.x)>.6?vP.zy:vP.xy;vec4 d=texture(uN,q*uMat.w);vec2 g=(d.xy-.5)*uMat.z;vec3 tx=abs(n.y)>.6?vec3(1,0,0):normalize(cross(vec3(0,1,0),n)),ty=cross(n,tx);n=normalize(n+tx*g.x+ty*g.y);ao=d.z;b*=mix(1.,d.z*1.25,.7);}
vec3 v=normalize(uEye-vP);float nv=max(dot(n,v),.02);float a=rough*rough;vec3 f0=mix(vec3(.04),b,uMat.y),df=b*(1.-uMat.y);
vec3 c=(df*amb(n)+env(reflect(-v,n),rough)*(f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.))*.55)*ao;
float nl=max(dot(n,uSun),0.);if(nl>0.){float s=sun(vP,nl);vec3 h=normalize(v+uSun);c+=(df*.3183*3.1416+f0*ggx(max(dot(n,h),0.),a)*vis(nv,nl,a)*3.1416)*uSunC*nl*s;}
for(int i=0;i<4;i++){if(uLa[i].w<=0.)break;vec3 l=uLa[i].xyz-vP;float d2=dot(l,l);l*=inversesqrt(d2);float k=max(dot(n,l),0.)*uLa[i].w/(d2+6.);if(k>0.){vec3 h=normalize(v+l);c+=(df+f0*ggx(max(dot(n,h),0.),a)*vis(nv,max(dot(n,l),0.),a)*3.1416)*uLc[i]*k;}}
c+=t.rgb*vC.rgb*vC.a*uGlow+t.rgb*(1.-t.a)*uLit;o=show(fogged(c),1.);}`],
  /* the floor: an NBA court drawn from its real measurements, so every line stays sharp up close */
  court: [`${HEAD}
layout(location=0)in vec3 aP;uniform mat4 uVP;out vec3 vP;void main(){vP=aP;gl_Position=uVP*vec4(aP,1.);}`,
  `${HEAD}in vec3 vP;${LIGHT}
uniform sampler2D uT,uN,uW;uniform float uWet,uTime,uLay,uPar;uniform vec4 uFt[12];uniform vec3 uCo[5];out vec4 o;
const float L=14.325,W=7.62,HX=12.725,ARC=7.24,COR=6.706,KY=2.438,FX=8.534,CR=1.829;
float ln(float d,float w,float a){return 1.-smoothstep(w-a,w+a,abs(d));}
float inn(float d,float a){return 1.-smoothstep(-a,a,d);}
void main(){vec4 d=texture(uN,vP.xz*.42);vec4 d2=texture(uN,vP.zx*.093+.37);vec4 w=texture(uW,vP.xz*.041);vec4 w2=texture(uW,vP.zx*.013+.2);
vec2 p=vec2(abs(vP.x),vP.z);float z=abs(p.y),a0=clamp(length(fwidth(vP.xz))*.55,.002,.25);const float T=.031;
float db=max(p.x-L,z-W),hd=length(vec2(p.x-HX,p.y)),d3=max(hd-ARC,z-COR),dk=max(z-KY,FX-p.x),fc=length(vec2(p.x-FX,p.y)),cc=length(p);
vec3 col=mix(uCo[0],uCo[1],inn(d3,a0));{vec2 g=vP.xz/.76;float k=mod(floor(g.x)+floor(g.y),2.),s=(k>0.?g.x:g.y)*5.,f=1.-clamp(length(fwidth(vP.xz))*9.,0.,1.),j=fract(sin(dot(vec2(floor(s),floor(g.x)*7.+floor(g.y)*13.),vec2(12.9898,78.233)))*43758.5);col*=1.+uPar*((k-.5)*.16+f*((j-.5)*.24-smoothstep(.88,1.,fract(s))*.26));}col=mix(col,uCo[2],inn(dk,a0));col=mix(col,uCo[2],inn(cc-CR,a0));col=mix(uCo[3],col,inn(db,a0));
float l=ln(db+T,T,a0);l=max(l,ln(p.x,T,a0)*step(z,W));l=max(l,ln(d3,T,a0)*step(p.x,L));l=max(l,ln(dk,T,a0)*step(p.x,L));
float an=atan(z,p.x-FX);l=max(l,ln(fc-CR,T,a0)*(p.x<FX?1.:step(.5,fract(an*3.5+.25))));l=max(l,ln(cc-CR,T,a0));
l=max(l,p.x<HX?ln(hd-1.219,T,a0):ln(z-1.219,T,a0)*step(p.x,HX+.38));
l=max(l,ln(p.x-(L-8.534),T,a0)*step(W-.915,z)*step(z,W));{float b=L-p.x,k=step(KY,z)*(1.-smoothstep(KY+.2-a0,KY+.2+a0,z));l=max(l,k*(1.-smoothstep(.152-a0,.152+a0,abs(b-2.286))));l=max(l,k*ln(b-3.353,T,a0));l=max(l,k*ln(b-4.267,T,a0));l=max(l,k*ln(b-5.182,T,a0));}
col=mix(col,uCo[4],l);
{vec2 u=vec2(vP.z/2.9*.25+.25,.5-vP.x/2.9*.5);vec4 t=textureGrad(uT,u,dFdx(vP.z)*vec2(.0862,0.)+dFdx(vP.x)*vec2(0.,-.1724),dFdy(vP.z)*vec2(.0862,0.)+dFdy(vP.x)*vec2(0.,-.1724));if(max(p.x,z)<2.9)col=mix(col,t.rgb,t.a);}
{float s=vP.x>0.?1.:-1.;vec2 u=vec2(.75+s*vP.z/6.2*.25,.25-(p.x-L-.95)/.62*.125);vec4 t=textureGrad(uT,u,dFdx(vP.z)*vec2(.0403,0.)+dFdx(vP.x)*vec2(0.,.2),dFdy(vP.z)*vec2(.0403,0.)+dFdy(vP.x)*vec2(0.,.2));if(z<6.2&&abs(p.x-L-.95)<.62)col=mix(col,t.rgb,t.a);}
float edge=inn(max(p.x-L-1.9,z-W-1.35),a0+.01);float wear=smoothstep(.52,.86,w.r*.62+d.z*.30+w2.g*.16-.06);float pt=edge*(1.-wear*.34);
vec3 as=vec3(.105,.102,.104)*(.55+d.z*.95)*(.72+w2.r*.6);as*=mix(1.,.55,smoothstep(.56,.62,w.b));
vec3 b=mix(as,col*(.88+.20*d.z)*(.93+.14*w2.r),pt);
float puddle=uWet*smoothstep(.42,.60,w2.b*.6+w.g*.4+uWet*.10-.05),rough=mix(mix(.93,.55,pt),.32,uWet*.75);rough=mix(rough,.05,puddle);b*=mix(1.,.55,uWet*.8);
vec2 g=(d.xy-.5)*mix(.85,.26,pt)+(d2.xy-.5)*.18;g*=1.-puddle;if(puddle>0.){float t=uTime*3.;g+=puddle*.03*vec2(sin(vP.x*31.+t*2.1)+sin(vP.z*47.-t*3.3),cos(vP.z*37.+t*2.7));}
vec3 n=normalize(vec3(g.x,1.,g.y)),v=normalize(uEye-vP);float nv=max(dot(n,v),.02),a=max(rough*rough,.004);
float ao=1.;for(int i=0;i<12;i++){vec4 f=uFt[i];if(f.w<=0.)continue;vec2 q=vP.xz-f.xz;float r=dot(q,q);float h=f.y;ao*=1.-f.w*.62*exp(-r*(5.2/(1.+h*3.)))/(1.+h*2.4)-f.w*.30*exp(-r*1.1)/(1.+h*1.6);}
float fr=pow(1.-nv,5.);vec3 c=b*amb(n)*ao*mix(.75,1.,d.z)+env(reflect(-v,n),rough)*(.04+(max(1.-rough,.04)-.04)*fr)*ao*(.35+.9*uWet);
float nl=max(dot(n,uSun),0.);if(nl>0.){float s=sun(vP,1.);vec3 h=normalize(v+uSun);c+=(b+.04*ggx(max(dot(n,h),0.),a)*vis(nv,nl,a)*3.1416)*uSunC*nl*s;}
for(int i=0;i<4;i++){if(uLa[i].w<=0.)break;vec3 l=uLa[i].xyz-vP;float l2=dot(l,l);l*=inversesqrt(l2);float nk=max(dot(n,l),0.),k=nk*uLa[i].w/(l2+6.);if(k>0.){vec3 h=normalize(v+l);c+=(b+.04*ggx(max(dot(n,h),0.),a)*vis(nv,nk,a)*3.1416)*uLc[i]*k*mix(.75,1.,ao);}}
float al=1.;if(uLay>0.)al=1.-clamp(puddle*(.12+fr*.9)+uWet*.10*pt+uLay*.05*pt,0.,.62);o=show(fogged(c),al);}`],
  /* people */
  body: [`${HEAD}
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aU;layout(location=3)in uvec4 aB;
uniform mat4 uVP;uniform vec4 uB[54];uniform vec4 uSway;uniform float uFlip,uLine;uniform vec2 uPx;out vec3 vN,vP,vR;out vec2 vU;out float vL;flat out int vM;
void main(){vec3 r=aP;int m=int(aB.w);vM=m&15;float ao=float(m>>4)/15.;
if(vM==1){float k=smoothstep(1.25,.8,r.y/uSway.w)*.6+smoothstep(.95,.5,r.y/uSway.w)*.8;r.xz+=uSway.xy*k*.035+sin(r.y*17.+uSway.z*9.+r.x*11.)*k*.006*length(uSway.xy);}
vec4 q=vec4(r,1.),n=vec4(aN,0.);int a=int(aB.x)*3,b=int(aB.y)*3;float w=float(aB.z)/255.;vL=vM==3?w:ao;if(a==b)w=1.;
vec3 p=w*vec3(dot(uB[a],q),dot(uB[a+1],q),dot(uB[a+2],q))+(1.-w)*vec3(dot(uB[b],q),dot(uB[b+1],q),dot(uB[b+2],q));
vN=w*vec3(dot(uB[a],n),dot(uB[a+1],n),dot(uB[a+2],n))+(1.-w)*vec3(dot(uB[b],n),dot(uB[b+1],n),dot(uB[b+2],n));
if(uFlip>0.){p.y=-p.y;vN.y=-vN.y;}vP=p;vR=aP;vU=aU;gl_Position=uVP*vec4(p,1.);
if(uLine>0.){vec4 c=uVP*vec4(normalize(vN),0.);float l=length(c.xy);if(l>1e-4)gl_Position.xy+=c.xy/l*uLine*uPx*gl_Position.w*clamp(9./gl_Position.w,.45,1.5);gl_Position.z+=.0004*gl_Position.w;}}`,
  `${HEAD}in vec3 vN,vP,vR;in vec2 vU;in float vL;flat in int vM;${LIGHT}
uniform sampler2D uT,uN,uD;uniform vec4 uTint,uRim;uniform float uStone,uGhost,uSweat,uDet,uFlip,uLine;out vec4 o;
float step2(float x){return .60*smoothstep(-.015,.045,x)+.40*smoothstep(.44,.52,x);}
float hash(vec3 p){return fract(sin(dot(floor(p),vec3(12.98,78.23,37.71)))*43758.5);}
void main(){if(uGhost>0.){vec2 g=mod(floor(gl_FragCoord.xy),4.);if(mod(g.x*2.+g.y*3.+floor(g.x*.5)*5.,8.)/8.<uGhost)discard;}
if(uFlip>0.&&vP.y>0.)discard;if(uLine>0.){o=show(fogged(vec3(.012,.008,.012)+uRim.rgb*uRim.a*.55),1.);return;}
vec3 n=normalize(vN),v=normalize(uEye-vP);if(!gl_FrontFacing)n=-n;vec3 b=texture(uT,vU).rgb;vec4 nm=texture(uN,vU);float ao=vM==3?1.:vL,rough=.8,f0=.04,sheen=0.;vec3 wrap=vec3(0.);
if(vM==3){vec2 q=vec2(vR.x+vR.z*.83,vR.y+vR.z*.37-vR.x*.21)*7.5;vec4 d=texture(uD,q);float h=d.b*.62+texture(uD,q*2.3+.3).b*.38;if(h<vL*.84+.03)discard;b*=.35+h*.9;ao=.35+.65*vL;rough=.6;sheen=.05;n=normalize(n+vec3(d.x-.5,d.y-.5,d.x-d.y)*1.6);}
vec2 g=(nm.xy-.5)*2.;
if(uDet>0.&&vM<2){vec2 q=vM==1?vec2(atan(vR.x,vR.z)*2.1+vR.x*3.,vR.y*7.)*1.4:vR.xy*8.+vR.zz*5.;vec4 d=texture(uD,q);g+=(d.xy-.5)*(vM==1?.55:.22)*uDet;}
{vec3 dx=dFdx(vP),dy=dFdy(vP);vec2 ux=dFdx(vU),uy=dFdy(vU);vec3 c1=cross(dy,n),c2=cross(n,dx);vec3 T=c1*ux.x+c2*uy.x,B=c1*ux.y+c2*uy.y;float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12));n=normalize(n-(T*g.x+B*g.y)*m*.9);}
if(vM==0){float s=uSweat*(.6+.4*nm.a);rough=mix(.56,.30,s);f0=.032;wrap=vec3(.34,.13,.07);b*=1.+.05*s;}
else if(vM==1){rough=.86;f0=.035;sheen=.10;}
else if(vM==2){rough=.42;f0=.045;}
else if(vM==4){rough=.24;f0=.55;}
else if(vM==5){rough=.09;f0=.05;}
else if(vM==6)rough=.7;
ao*=nm.b;
if(uStone>0.){float s=hash(vR*34.)*.22+hash(vR*13.)*.2+texture(uD,vR.xy*3.).b*.4;b=mix(b,vec3(.34,.33,.30)*(.45+s),uStone);rough=mix(rough,.92,uStone);wrap*=1.-uStone;}
{float g=uTint.a*(vM==0?1.:vM==3?.5:.22);b=mix(b,uTint.rgb*(.42+1.7*dot(b,vec3(.35,.5,.15))),g);}
float nv=max(dot(n,v),.03),a=rough*rough,fr=pow(1.-nv,5.);
vec3 c=(b*amb(n)+env(reflect(-v,n),rough)*(f0+(max(1.-rough,f0)-f0)*fr)*.8+sheen*uSkyA*pow(1.-nv,3.))*ao;
float d=dot(n,uSun);if(d>-.4){float s=sun(vP,max(d,0.));vec3 h=normalize(v+uSun);float nl=max(d,0.);vec3 dl=vec3(step2(d+wrap.r*.28),step2(d+wrap.g*.28),step2(d+wrap.b*.28));float gl=f0*ggx(max(dot(n,h),0.),a)*vis(nv,nl,a)*3.1416*nl;float hot=(vM==0||vM==2||vM==4)?smoothstep(.10,.17,gl)*(vM==0?.16+.22*uSweat:.30):gl*.6;c+=(b*dl*mix(vec3(s),vec3(1.),wrap*.25)+hot*s)*uSunC*mix(1.,ao,.6);float edge=smoothstep(.62,.74,1.-nv)*smoothstep(-.1,.35,d)*s;c+=edge*uSunC*(vM==1?.10:.17);}
for(int i=0;i<4;i++){if(uLa[i].w<=0.)break;vec3 l=uLa[i].xyz-vP;float l2=dot(l,l);l*=inversesqrt(l2);float nk=dot(n,l),k=uLa[i].w/(l2+6.);vec3 h=normalize(v+l);float q=step2(nk+wrap.r*.2);float gl=f0*ggx(max(dot(n,h),0.),a)*vis(nv,max(nk,0.),a)*3.1416*max(nk,0.);c+=(b*q+(vM==0||vM==2?smoothstep(.10,.18,gl)*.24:gl*.5))*uLc[i]*k*mix(1.,ao,.6);}
c+=uRim.rgb*uRim.a*(pow(1.-nv,2.4)*2.4+.05);o=show(fogged(c),1.);}`],
  deepS: [`${HEAD}
layout(location=0)in vec3 aP;uniform mat4 uLP,uM;void main(){gl_Position=uLP*uM*vec4(aP,1.);}`, `${HEAD}void main(){}`],
  deepB: [`${HEAD}
layout(location=0)in vec3 aP;layout(location=3)in uvec4 aB;uniform mat4 uLP;uniform vec4 uB[54];
void main(){vec4 q=vec4(aP,1.);int a=int(aB.x)*3,b=int(aB.y)*3;float w=float(aB.z)/255.;if(a==b)w=1.;gl_Position=uLP*vec4(w*vec3(dot(uB[a],q),dot(uB[a+1],q),dot(uB[a+2],q))+(1.-w)*vec3(dot(uB[b],q),dot(uB[b+1],q),dot(uB[b+2],q)),1.);}`, `${HEAD}void main(){}`],
  /* where somebody just was, in light */
  echo: [`${HEAD}
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=3)in uvec4 aB;uniform mat4 uVP;uniform vec4 uB[54];out vec3 vN,vP;
void main(){vec4 q=vec4(aP,1.),n=vec4(aN,0.);int a=int(aB.x)*3,b=int(aB.y)*3;float w=float(aB.z)/255.;if(a==b)w=1.;
vec3 p=w*vec3(dot(uB[a],q),dot(uB[a+1],q),dot(uB[a+2],q))+(1.-w)*vec3(dot(uB[b],q),dot(uB[b+1],q),dot(uB[b+2],q));vN=w*vec3(dot(uB[a],n),dot(uB[a+1],n),dot(uB[a+2],n))+(1.-w)*vec3(dot(uB[b],n),dot(uB[b+1],n),dot(uB[b+2],n));vP=p;gl_Position=uVP*vec4(p,1.);gl_Position.z+=.004*gl_Position.w;}`,
  `${HEAD}in vec3 vN,vP;uniform vec3 uEye,uC;uniform float uK,uLdr;out vec4 o;void main(){float f=1.-abs(dot(normalize(vN),normalize(uEye-vP)));vec3 c=uC*(.16+1.25*pow(f,1.8))*uK;if(uLdr>0.)c=pow(min(c,vec3(1.)),vec3(.6));o=vec4(c,0.);}`],
  sky: [`${HEAD}
out vec2 vU;out vec3 vP;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vU=p;vP=vec3(0.);gl_Position=vec4(p,.99999,1.);}`,
  `${HEAD}in vec2 vU;in vec3 vP;${LIGHT}
uniform mat4 uIV;uniform sampler2D uT;uniform float uGain;out vec4 o;
void main(){vec4 a=uIV*vec4(vU,1.,1.),b=uIV*vec4(vU,-1.,1.);vec3 d=normalize(a.xyz/a.w-b.xyz/b.w);vec2 u=vec2(atan(d.z,d.x)/6.2831853+.5,clamp(.92-d.y*.92,0.,1.));vec3 c=textureLod(uT,u,0.).rgb;c*=c;o=show(c*uGain,1.);}`],
  spark: [`${HEAD}
layout(location=0)in vec2 aQ;layout(location=1)in vec4 iP;layout(location=2)in vec4 iC;layout(location=3)in vec4 iX;
uniform mat4 uVP;uniform vec3 uR,uU;out vec2 vU;out vec4 vC;
void main(){float c=cos(iX.x),s=sin(iX.x);vec2 q=vec2(aQ.x*iX.z,aQ.y);q=vec2(q.x*c-q.y*s,q.x*s+q.y*c)*iP.w;vec3 p=iP.xyz;
if(iX.w>.5&&iX.w<1.5)p+=vec3(q.x,0.,q.y);else if(iX.w>1.5)p+=uR*aQ.x*iX.z*iP.w+vec3(0.,aQ.y*iP.w,0.);else p+=uR*q.x+uU*q.y;
float k=floor(iX.y+.5);vU=(vec2(mod(k,8.),floor(k/8.))+aQ*vec2(.5,-.5)*.97+.5)/8.;vC=iC;gl_Position=uVP*vec4(p,1.);}`,
  `${HEAD}in vec2 vU;in vec4 vC;uniform sampler2D uT;uniform float uLdr;out vec4 o;
void main(){vec4 t=texture(uT,vU);float a=t.a*abs(vC.a);vec3 c=t.rgb*vC.rgb*a;if(uLdr>0.)c=pow(min(c,vec3(1.)),vec3(.6));o=vec4(c,vC.a<0.?0.:min(a,1.));}`],
  crowd: [`${HEAD}
layout(location=0)in vec2 aQ;layout(location=1)in vec4 iP;layout(location=2)in vec4 iX;uniform mat4 uVP;uniform float uTime,uHype;uniform vec3 uEye;out vec2 vU;out vec3 vP;out float vK;
void main(){vec2 d=normalize(uEye.xz-iP.xz);vec3 r=vec3(d.y,0.,-d.x);float t=uTime*(2.2+iX.y*1.4)+iX.y*40.;float h=uHype*smoothstep(iX.y*.7,iX.y*.7+.2,uHype);float up=h*abs(sin(t*1.7))*.32+.018*sin(t);
float cheer=h>.25?3.+step(0.,sin(t*1.7+.8)):floor(fract(iX.y*7.31)*2.999);vec3 p=iP.xyz+r*aQ.x*iP.w*.5+vec3(0.,(aQ.y*.5+.5)*iP.w*1.0+up,0.);vU=vec2((iX.x+aQ.x*iX.z*.5+.5)/8.,1.-(cheer+.5-aQ.y*.5)/5.);vP=p;vK=iX.w;gl_Position=uVP*vec4(p,1.);}`,
  `${HEAD}in vec2 vU;in vec3 vP;in float vK;${LIGHT}
uniform sampler2D uT;out vec4 o;void main(){vec4 t=texture(uT,vU);if(t.a<.5)discard;vec3 c=t.rgb;c*=c;c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.62);o=show(fogged(c*vK*(uSkyA*1.3+uSunC*.42+uLc[0]*.5*step(.001,uLa[0].w))),1.);}`],
  line: [`${HEAD}
layout(location=0)in vec3 aP;layout(location=1)in vec4 aC;layout(location=2)in float aE;uniform mat4 uVP;out vec4 vC;out float vE;void main(){vC=aC;vE=aE;gl_Position=uVP*vec4(aP,1.);}`,
  `${HEAD}in vec4 vC;in float vE;out vec4 o;void main(){float a=max(0.,1.-vE*vE);float k=abs(vC.a)*a;o=vec4(vC.rgb*k+vec3(pow(a,6.)*abs(vC.a)*.6),vC.a<0.?0.:k);}`],
  bubble: [`${HEAD}
layout(location=0)in vec3 aP;uniform mat4 uVP;uniform vec4 uAt;uniform vec3 uSq;out vec3 vN,vP;void main(){vec3 p=aP*uSq*uAt.w+uAt.xyz;vN=normalize(aP/uSq);vP=p;gl_Position=uVP*vec4(p,1.);}`,
  `${HEAD}in vec3 vN,vP;uniform vec3 uEye,uC;uniform float uK,uTime;out vec4 o;void main(){vec3 v=normalize(uEye-vP);float f=pow(max(0.,1.-abs(dot(normalize(vN),v))),2.4);float h=sin(vP.y*16.+vP.x*9.)*sin(vP.z*16.-vP.y*7.);float k=(f*1.6+.05+.10*smoothstep(.55,.9,h+.25*sin(uTime*4.+vP.y*5.)))*uK;o=vec4(uC*k,k*.3);}`],
  /* after the picture is drawn */
  bright: [`${HEAD}
out vec2 vU;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vU=p*.5+.5;gl_Position=vec4(p,0.,1.);}`,
  `${HEAD}in vec2 vU;uniform sampler2D uT;uniform vec4 uS;uniform float uK;out vec4 o;
vec3 f(vec2 u){vec3 c=min(texture(uT,min(u,uS.zw)).rgb,vec3(24.));if(uK>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(uK,uK*2.6,l);}return c;}
void main(){vec2 u=vU*(uS.zw+uS.xy*.5);vec2 e=uS.xy;vec3 c=f(u)*4.;c+=f(u+vec2(e.x,e.y));c+=f(u+vec2(-e.x,e.y));c+=f(u+vec2(e.x,-e.y));c+=f(u-e);o=vec4(c/8.,1.);}`],
  up: [`${HEAD}
out vec2 vU;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vU=p*.5+.5;gl_Position=vec4(p,0.,1.);}`,
  `${HEAD}in vec2 vU;uniform sampler2D uT;uniform vec4 uS;out vec4 o;void main(){vec2 e=uS.xy;vec3 c=texture(uT,vU+vec2(-e.x*2.,0.)).rgb+texture(uT,vU+vec2(e.x*2.,0.)).rgb+texture(uT,vU+vec2(0.,e.y*2.)).rgb+texture(uT,vU-vec2(0.,e.y*2.)).rgb;c+=2.*(texture(uT,vU+e).rgb+texture(uT,vU-e).rgb+texture(uT,vU+vec2(e.x,-e.y)).rgb+texture(uT,vU+vec2(-e.x,e.y)).rgb);o=vec4(c/12.,1.);}`],
  film: [`${HEAD}
out vec2 vU;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vU=p*.5+.5;gl_Position=vec4(p,0.,1.);}`,
  `${HEAD}in vec2 vU;uniform sampler2D uT,uB;uniform vec2 uS;uniform float uBloom,uExp,uTime,uCold,uHit,uInk;uniform vec3 uLift,uGain;uniform vec2 uE;out vec4 o;
float lum(vec2 u){vec3 c=texture(uT,u*uS).rgb*uExp;float l=dot(c,vec3(.3,.59,.11));return l/(l+.55);}
vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 u=vU;vec2 q=vU-.5;vec3 c;if(uHit>0.){vec2 k=q*uHit*.035;c=vec3(texture(uT,(u+k)*uS).r,texture(uT,u*uS).g,texture(uT,(u-k)*uS).b);}else c=texture(uT,u*uS).rgb;
c+=texture(uB,u).rgb*uBloom;c*=uExp;float v=1.-dot(q,q)*.62;c*=v;c=film(c);c=pow(c,vec3(1./2.2));c=c*uGain+uLift*(1.-c);float l=dot(c,vec3(.3,.59,.11));float z=l*7.;float f=floor(z)+smoothstep(.30,.70,fract(z));float l2=mix(l,(f+.0)/7.+.02,.45);l2=mix(l2,l2*l2*(3.-2.*l2),.30);c*=l2/max(l,.02);c=mix(vec3(l2),c,1.16);if(uInk>0.){float a=lum(vU+vec2(uE.x,0.))-lum(vU-vec2(uE.x,0.)),b=lum(vU+vec2(0.,uE.y))-lum(vU-vec2(0.,uE.y));float k=smoothstep(.16,.46,sqrt(a*a+b*b));c*=1.-k*uInk;}if(uCold>0.)c=mix(c,vec3(l*.72,l*.92,l*1.12),uCold*.75);
c+=(fract(sin(dot(gl_FragCoord.xy+uTime,vec2(12.9898,78.233)))*43758.5453)-.5)*.018;o=vec4(c,1.);}`]
};

class Renderer {
  constructor(canvas, o = {}) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', depth: false, stencil: false, preserveDrawingBuffer: !!o.keep });
    if (!gl) throw new Error('no webgl2');
    this.cv = canvas; this.lost = false; this.res = 1; this.t = 0; this.fine = 1; this.ink = 1.5; this.fx = { cold: 0, hit: 0 };
    this.boot();
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.boot(); this.lost = false; this.onback && this.onback(); });
  }
  boot() {
    const gl = this.gl; this.P = {}; this.sizeW = 0;
    this.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); gl.getExtension('OES_texture_float_linear');
    for (const k in SRC) this.P[k] = this.program(SRC[k][0], SRC[k][1]);
    this.SM = 2048; this.sh = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.sh); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.SM, this.SM);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.sh, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.white = this.texture(this.solid('#ffffff'), { mip: 0 }); this.flat = this.texture(this.solid('#8080ff'), { mip: 0, raw: 1 });
    this.detail = this.makeDetail(); this.wearT = this.makeWear();
    this.maxS = 900; this.sd = new Float32Array(this.maxS * 12); this.sn = 0;
    const quad = this.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const va = this.sva = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.sb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.sb); gl.bufferData(gl.ARRAY_BUFFER, this.sd.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(1 + i, 1); }
    this.maxL = 6000; this.ld = new Float32Array(this.maxL * 8); this.ln = 0;
    this.lva = gl.createVertexArray(); gl.bindVertexArray(this.lva); this.lb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.lb); gl.bufferData(gl.ARRAY_BUFFER, this.ld.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 32, 28);
    gl.bindVertexArray(null); this.nova = gl.createVertexArray(); this.sphere = this.ball(20, 14);
  }
  solid(c) { const e = document.createElement('canvas'); e.width = e.height = 4; const x = e.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 4, 4); return e; }
  program(v, f) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o) + s.slice(0, 200)); gl.attachShader(p, o); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); }
    gl.useProgram(p); if (u.uT) gl.uniform1i(u.uT, 0); if (u.uSh) gl.uniform1i(u.uSh, 1); if (u.uN) gl.uniform1i(u.uN, 2); if (u.uD) gl.uniform1i(u.uD, 3); if (u.uW) gl.uniform1i(u.uW, 3); if (u.uB && f.includes('sampler2D uT,uB')) gl.uniform1i(u.uB, 2);
    return { p, u };
  }
  /* raw = numbers, not colours */
  texture(src, o = {}) {
    const gl = this.gl, t = gl.createTexture(), F = o.raw ? gl.RGBA8 : gl.SRGB8_ALPHA8; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.pre);
    if (src.data) gl.texImage2D(gl.TEXTURE_2D, 0, F, src.width, src.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, src.data instanceof Uint8Array ? src.data : new Uint8Array(src.data.buffer)); else gl.texImage2D(gl.TEXTURE_2D, 0, F, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const w = o.clamp ? gl.CLAMP_TO_EDGE : gl.REPEAT; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); this.filter(o); return t;
  }
  filter(o) {
    const gl = this.gl; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (o.mip === 0) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    else { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, o.an || 2); if (o.maxLod !== undefined) gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, o.maxLod); }
  }
  /* textures the graphics chip paints for itself, in a blink */
  bake(w, h, fs, o = {}, set) {
    const gl = this.gl, P = this.program(`${HEAD}out vec2 vU;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vU=p*.5+.5;gl_Position=vec4(p,0.,1.);}`, `${HEAD}in vec2 vU;out vec4 o;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){return vec2(h1(p),h1(p+17.7));}
float vn(vec2 p,float w){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(h1(mod(i,w)),h1(mod(i+vec2(1,0),w)),f.x),mix(h1(mod(i+vec2(0,1),w)),h1(mod(i+vec2(1,1),w)),f.x),f.y);}
float fbm(vec2 p,float w,int n){float a=.5,s=0.,t=0.;for(int i=0;i<n;i++){s+=a*vn(p,w);t+=a;a*=.55;p*=2.;w*=2.;}return s/t;}
vec2 cell(vec2 p,float w){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),q=g+h2(mod(i+g,w))-f;float d=dot(q,q);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(vec2(a,b));}
${fs}`);
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.useProgram(P.p); if (set) set(P.u, gl); const va = gl.createVertexArray(); gl.bindVertexArray(va); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); gl.deleteVertexArray(va);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteProgram(P.p); gl.bindTexture(gl.TEXTURE_2D, t); const W = o.clamp ? gl.CLAMP_TO_EDGE : gl.REPEAT; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, o.wrapX ? gl.REPEAT : W); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, W); this.filter(o); return t;
  }
  /* close-up grain: rg = bumps of knit cloth, b = noise for hair and stone */
  makeDetail() { return this.bake(256, 256, `float H(vec2 u){vec2 p=u*32.;float k=sin(p.x*6.2832)*sin(p.y*6.2832);vec2 q=u*32.+.5;float r=sin(q.x*6.2832*.5+floor(q.y)*3.14159);return k*.5+r*.2+vn(u*64.,64.)*.5;}
void main(){float e=1./256.;float a=H(vU),b=H(vU+vec2(e,0.)),c=H(vU+vec2(0.,e));vec2 z=cell(vU*42.,42.);o=vec4(.5+(a-b)*.55,.5+(a-c)*.55,clamp(1.-z.x*1.15,0.,1.),1.);}`, { raw: 1 }); }
  /* asphalt: rg = bumps, b = stones and pits */
  makeAsphalt() { return this.bake(1024, 1024, `float H(vec2 u){vec2 a=cell(u*92.,92.),b=cell(u*168.+3.,168.);float s=smoothstep(.55,.12,a.x)*.75+smoothstep(.5,.1,b.x)*.4;return s+fbm(u*24.,24.,4)*.55;}
void main(){float e=1./1024.;float h=H(vU),x=H(vU+vec2(e,0.)),y=H(vU+vec2(0.,e));vec2 c=cell(vU*92.,92.);float tone=.42+.42*h+.22*(h1(floor(vU*92.))-.5)*smoothstep(.5,.2,c.x);o=vec4(.5+(h-x)*.9,.5+(h-y)*.9,clamp(tone*.82,0.,1.),1.);}`, { raw: 1, an: 8 }); }
  /* big slow patterns: r = where paint wears off, g = stains, b = cracks */
  makeWear() { return this.bake(512, 512, `void main(){float r=fbm(vU*6.,6.,6);float g=fbm(vU*3.+5.,3.,5);vec2 w=vec2(fbm(vU*8.,8.,4),fbm(vU*8.+3.,8.,4))-.5;vec2 c=cell(vU*3.+w*.42,3.);float k=c.y-c.x;float cr=smoothstep(.028,.0,k)*smoothstep(.35,.6,fbm(vU*4.+9.,4.,3));o=vec4(r,g,cr*.62+.38*smoothstep(.45,.7,fbm(vU*14.+2.,14.,4))*0.9,1.);}`, { raw: 1 }); }
  mesh(g) {
    const gl = this.gl, va = gl.createVertexArray(), del = []; gl.bindVertexArray(va);
    const put = (loc, arr, n, type = gl.FLOAT, norm = false, int = false) => { const b = gl.createBuffer(); del.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); if (int) gl.vertexAttribIPointer(loc, n, type, 0, 0); else gl.vertexAttribPointer(loc, n, type, norm, 0, 0); };
    put(0, g.p, 3); put(1, g.n, 3); put(2, g.u, 2); if (g.b) put(3, g.b, 4, gl.UNSIGNED_BYTE, false, true); else put(3, g.c, 4, gl.UNSIGNED_BYTE, true);
    const ib = gl.createBuffer(); del.push(ib); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.i, gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { va, n: g.i.length, t: g.i instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, del };
  }
  free(m) { const gl = this.gl; if (!m) return; for (const b of m.del || []) gl.deleteBuffer(b); if (m.va) gl.deleteVertexArray(m.va); }
  ball(a, b) {
    const p = [], n = [], u = [], c = [], ix = [];
    for (let i = 0; i <= b; i++) for (let j = 0; j <= a; j++) { const t = i / b * Math.PI, f = j / a * Math.PI * 2, x = Math.sin(t) * Math.cos(f), y = Math.cos(t), z = Math.sin(t) * Math.sin(f); p.push(x, y, z); n.push(x, y, z); u.push(j / a, i / b); c.push(255, 255, 255, 0); }
    for (let i = 0; i < b; i++) for (let j = 0; j < a; j++) { const q = i * (a + 1) + j; ix.push(q, q + 1, q + a + 1, q + 1, q + a + 2, q + a + 1); }
    return this.mesh({ p: new Float32Array(p), n: new Float32Array(n), u: new Float32Array(u), c: new Uint8Array(c), i: new Uint16Array(ix) });
  }
  /* the HDR picture and the small ones the glow is made from */
  targets(W, H) {
    const gl = this.gl; if (this.sizeW === W && this.sizeH === H) return; this.sizeW = W; this.sizeH = H;
    for (const t of this.rt || []) { gl.deleteFramebuffer(t.f); if (t.t) gl.deleteTexture(t.t); for (const r of t.r || []) gl.deleteRenderbuffer(r); } this.rt = [];
    const tex = (w, h) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, this.fmt, w, h); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); const o = { f, t, w, h }; this.rt.push(o); return o; };
    if (!this.hdr) return;
    for (const F of this.fmt ? [this.fmt] : [gl.R11F_G11F_B10F, gl.RGBA16F]) {
      this.fmt = F; const S = gl.getInternalformatParameter(gl.RENDERBUFFER, F, gl.SAMPLES) || [0], n = this.samples = Math.min(4, S[0] || 0);
      this.pic = tex(W, H); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { this.fmt = 0; continue; }
      const f = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, F, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
      gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      this.ms = { f, r: [c, d] }; this.rt.push(this.ms); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) break; this.fmt = 0;
    }
    if (!this.fmt) { this.hdr = false; return; }
    this.bl = []; let w = W >> 2, h = H >> 2; for (let i = 0; i < 4; i++) { this.bl.push(tex(Math.max(2, w), Math.max(2, h))); w >>= 1; h >>= 1; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /* phones that can't do HDR still need a depth buffer of their own */
  plain(W, H) {
    const gl = this.gl; if (this.pl && this.pl.w === W && this.pl.h === H) return this.pl; if (this.pl) { gl.deleteFramebuffer(this.pl.f); this.pl.r.forEach(r => gl.deleteRenderbuffer(r)); }
    const f = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA8, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.DEPTH_COMPONENT24, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    return this.pl = { f, w: W, h: H, r: [c, d] };
  }
  /* photographs of people, for the crowd: a sheet of cols x rows */
  photos(cols, rows, w, h, each) {
    const gl = this.gl, t = gl.createTexture(), W = cols * w, H = rows * h; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const f = gl.createFramebuffer(), d = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, this.SM, this.SM); gl.clear(gl.DEPTH_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND);
    const E = { sun: [-.35, .72, .6], sunC: [1.5, 1.45, 1.35], amb: [.42, .44, .48], gnd: [.2, .18, .16], fog: [0, 0, 0], fogR: [500, 0, 0, 0], la: new Float32Array(16), lc: new Float32Array(12) }, keep = [this.env, this.cam, this.VP, this.LP]; this.env = E; this.LP = mat.mul(mat.ortho(-9, 9, -9, 9, 1, 90), mat.look([-14, 29, 24], [0, 0, 0]));
    const P = this.P.body; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const o = each(c, r); this.cam = { eye: [0, 1.5, 7] }; this.VP = mat.mul(mat.ortho(-o.w / 2, o.w / 2, 0, o.h, .1, 20), mat.look([0, 0, 7], [0, 0, 0])); gl.viewport(c * w, (rows - 1 - r) * h, w, h); gl.useProgram(P.p); this.light(P); gl.uniform1f(P.u.uLdr, 1); this.tex(1, this.sh); this.people(P, [o.b], 0); }
    [this.env, this.cam, this.VP, this.LP] = keep; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteRenderbuffer(d); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); this.filter({ maxLod: 3 }); return t;
  }
  /* head shots for the scoreboard and menus */
  heads(list, n = 128) {
    const gl = this.gl, k = list.length, W = n * k, t = gl.createTexture(), f = gl.createFramebuffer(), d = gl.createRenderbuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, this.SM, this.SM); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, n); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    gl.viewport(0, 0, W, n); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
    const E = { sun: [-.5, .55, .67], sunC: [1.5, 1.42, 1.3], amb: [.36, .38, .44], gnd: [.2, .17, .15], fog: [0, 0, 0], fogR: [500, 0, 0, 0], la: new Float32Array(16), lc: new Float32Array(12) }, keep = [this.env, this.cam, this.VP, this.LP], P = this.P.body; this.env = E; this.LP = mat.mul(mat.ortho(-9, 9, -9, 9, 1, 90), mat.look([-14, 29, 24], [0, 0, 0]));
    list.forEach((a, i) => { for (let q = 0; q < 24; q++) a.update({ x: 0, y: 0, z: 0, f: Math.PI / 2 - .32, vx: 0, vz: 0, st: { k: 'pose', m: 0, t: 1, d: 1 }, id: 0 }, .05); const h = a.head, r = a.c.look && a.c.look.horns ? .235 : a.c.look && a.c.look.hair === 'afro' ? .22 : .185, y = h[1] + (a.c.look && a.c.look.horns ? .035 : -.015); this.cam = { eye: [h[0], y, 4] }; this.VP = mat.mul(mat.ortho(-r, r, -r, r, .1, 9), mat.look([h[0], y, h[2] + 4], [h[0], y, h[2]])); gl.viewport(i * n, 0, n, n); gl.useProgram(P.p); this.light(P); gl.uniform1f(P.u.uLdr, 1); this.tex(1, this.sh); this.people(P, [{ m: a.m, tex: a.tex, nm: a.nm, bones: a.bones, sway: [0, 0, 0, 1], sweat: .15 }], 0); });
    const px = new Uint8Array(W * n * 4); gl.readPixels(0, 0, W, n, gl.RGBA, gl.UNSIGNED_BYTE, px); [this.env, this.cam, this.VP, this.LP] = keep; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteRenderbuffer(d); gl.deleteTexture(t);
    const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); return list.map((a, i) => { const D = x.createImageData(n, n); for (let y = 0; y < n; y++) D.data.set(px.subarray(((n - 1 - y) * W + i * n) * 4, ((n - 1 - y) * W + i * n + n) * 4), y * n * 4); x.putImageData(D, 0, 0); return c.toDataURL('image/png'); });
  }
  /* everybody at the fence: [x, y, z, height, column, seed, mirrored, brightness] each */
  crowd(list, tex) {
    const gl = this.gl, va = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list.flat()), gl.STATIC_DRAW);
    for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(1 + i, 1); } gl.bindVertexArray(null); return { va, n: list.length, tex, del: [b] };
  }
  size() {
    const c = this.cv, w = c.clientWidth || 1, h = c.clientHeight || 1, dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    this.w = W; this.h = H; this.asp = w / h; const top = Math.min(1, 1700 / Math.max(W, H)); this.targets(Math.round(W * top), Math.round(H * top));
    this.rw = Math.max(2, Math.round(this.sizeW * this.res)); this.rh = Math.max(2, Math.round(this.sizeH * this.res));
  }
  begin(cam, env) {
    this.size(); this.env = env; this.cam = cam; const up = cam.roll ? [Math.sin(cam.roll) * (cam.side || 0), Math.cos(cam.roll), Math.sin(cam.roll)] : [0, 1, 0];
    this.V = mat.look(cam.eye, cam.at, up); this.VP = mat.mul(mat.persp(cam.fov, this.asp, .25, 420), this.V); const V = this.V; this.R = [V[0], V[4], V[8]]; this.U = [V[1], V[5], V[9]];
    const s = env.sun, L = [s[0] * 40, s[1] * 40, s[2] * 40], r = env.shR || 18; this.LP = mat.mul(mat.ortho(-r, r, -r * .74, r * .74, 4, 80), mat.look(L, [0, 0, 0], [0, 0, 1])); this.sn = 0; this.ln = 0; this.t += cam.dt || .016;
  }
  inv(m) {
    const o = new Float32Array(16), a = m, b = []; b[0] = a[0] * a[5] - a[1] * a[4]; b[1] = a[0] * a[6] - a[2] * a[4]; b[2] = a[0] * a[7] - a[3] * a[4]; b[3] = a[1] * a[6] - a[2] * a[5]; b[4] = a[1] * a[7] - a[3] * a[5]; b[5] = a[2] * a[7] - a[3] * a[6]; b[6] = a[8] * a[13] - a[9] * a[12]; b[7] = a[8] * a[14] - a[10] * a[12]; b[8] = a[8] * a[15] - a[11] * a[12]; b[9] = a[9] * a[14] - a[10] * a[13]; b[10] = a[9] * a[15] - a[11] * a[13]; b[11] = a[10] * a[15] - a[11] * a[14];
    const d = 1 / (b[0] * b[11] - b[1] * b[10] + b[2] * b[9] + b[3] * b[8] - b[4] * b[7] + b[5] * b[6]);
    o[0] = (a[5] * b[11] - a[6] * b[10] + a[7] * b[9]) * d; o[1] = (a[2] * b[10] - a[1] * b[11] - a[3] * b[9]) * d; o[2] = (a[13] * b[5] - a[14] * b[4] + a[15] * b[3]) * d; o[3] = (a[10] * b[4] - a[9] * b[5] - a[11] * b[3]) * d; o[4] = (a[6] * b[8] - a[4] * b[11] - a[7] * b[7]) * d; o[5] = (a[0] * b[11] - a[2] * b[8] + a[3] * b[7]) * d; o[6] = (a[14] * b[2] - a[12] * b[5] - a[15] * b[1]) * d; o[7] = (a[8] * b[5] - a[10] * b[2] + a[11] * b[1]) * d;
    o[8] = (a[4] * b[10] - a[5] * b[8] + a[7] * b[6]) * d; o[9] = (a[1] * b[8] - a[0] * b[10] - a[3] * b[6]) * d; o[10] = (a[12] * b[4] - a[13] * b[2] + a[15] * b[0]) * d; o[11] = (a[9] * b[2] - a[8] * b[4] - a[11] * b[0]) * d; o[12] = (a[5] * b[7] - a[4] * b[9] - a[6] * b[6]) * d; o[13] = (a[0] * b[9] - a[1] * b[7] + a[2] * b[6]) * d; o[14] = (a[13] * b[1] - a[12] * b[3] - a[14] * b[0]) * d; o[15] = (a[8] * b[3] - a[9] * b[1] + a[10] * b[0]) * d; return o;
  }
  tex(i, t) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }
  light(P) {
    const gl = this.gl, E = this.env, u = P.u; gl.uniformMatrix4fv(u.uVP, false, this.VP); gl.uniformMatrix4fv(u.uLP, false, this.LP); gl.uniform3fv(u.uSun, E.sun); gl.uniform3fv(u.uSunC, E.sunC); gl.uniform3fv(u.uSkyA, E.amb); gl.uniform3fv(u.uGndA, E.gnd); gl.uniform3fv(u.uFogC, E.fog); gl.uniform4fv(u.uFogR, E.fogR); gl.uniform3fv(u.uEye, this.cam.eye); gl.uniform4fv(u.uLa, E.la); gl.uniform3fv(u.uLc, E.lc); gl.uniform1f(u.uLdr, this.hdr ? 0 : 1);
  }
  go(m, n) { const gl = this.gl; gl.bindVertexArray(m.va); gl.drawElements(gl.TRIANGLES, n || m.n, m.t, 0); }
  item(P, s, M) {
    const gl = this.gl, u = P.u; if (s.two) gl.disable(gl.CULL_FACE); else { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); }
    gl.uniformMatrix4fv(u.uM, false, M); gl.uniform4fv(u.uMat, s.mat || [.85, 0, 0, 1]); gl.uniform1f(u.uCut, s.cut || 0); gl.uniform1f(u.uGlow, s.glow || 0); gl.uniform1f(u.uLit, s.lit || 0); gl.uniform3fv(u.uTint, s.tint || [1, 1, 1]); if (s.mat && s.mat[2]) this.tex(2, s.nt || this.asphalt); this.tex(0, s.tex || this.white); this.go(s.m);
  }
  people(P, B, flip) {
    const gl = this.gl, u = P.u; gl.enable(gl.CULL_FACE); gl.cullFace(flip ? gl.FRONT : gl.BACK); gl.uniform1f(u.uFlip, flip ? 1 : 0); this.tex(3, this.detail);
    for (const b of B) {
      gl.uniform4fv(u.uB, b.bones); gl.uniform4fv(u.uSway, b.sway || [0, 0, 0, 1]); gl.uniform4fv(u.uTint, b.tint || [0, 0, 0, 0]); gl.uniform4fv(u.uRim, b.rim || [0, 0, 0, 0]); gl.uniform1f(u.uStone, b.stone || 0); gl.uniform1f(u.uGhost, b.ghost || 0); gl.uniform1f(u.uSweat, b.sweat || 0); gl.uniform1f(u.uDet, flip ? 0 : this.fine);
      this.tex(0, b.tex); this.tex(2, b.nm || this.flat); this.go(b.m, flip ? b.m.body : 0); for (const x of b.extra || []) this.go(x);
    }
    if (flip || !this.ink) return; gl.cullFace(gl.FRONT); gl.uniform1f(u.uLine, this.ink); gl.uniform2f(u.uPx, 2 / this.rw, 2 / this.rh);
    for (const b of B) { if (b.ghost > .3) continue; gl.uniform4fv(u.uB, b.bones); gl.uniform4fv(u.uSway, b.sway || [0, 0, 0, 1]); gl.uniform4fv(u.uRim, b.rim || [0, 0, 0, 0]); gl.uniform1f(u.uGhost, 0); this.go(b.m); for (const x of b.extra || []) this.go(x); } gl.uniform1f(u.uLine, 0);
  }
  /* W: the world {S: fixed things, court, crowd}, D: things that move, B: people */
  draw(W, D, B) {
    const gl = this.gl, E = this.env; if (this.lost || this.skip) return; const S = W.S;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, this.SM, this.SM); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.4, 2.5);
    let P = this.P.deepS; const I = this.I = this.I || mat.id(); gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uLP, false, this.LP);
    for (const s of S) if (s.cast) { gl.uniformMatrix4fv(P.u.uM, false, I); this.go(s.m); } for (const s of D) if (s.cast !== 0) { gl.uniformMatrix4fv(P.u.uM, false, s.M); this.go(s.m); }
    P = this.P.deepB; gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uLP, false, this.LP); for (const b of B) if (!(b.ghost > .5) || b.keep) { gl.uniform4fv(P.u.uB, b.bones); this.go(b.m, b.m.body); }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    if (this.hdr) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms.f); gl.viewport(0, 0, this.rw, this.rh); } else { const p = this.plain(this.w, this.h); gl.bindFramebuffer(gl.FRAMEBUFFER, p.f); gl.viewport(0, 0, this.w, this.h); }
    gl.clearColor(E.fog[0], E.fog[1], E.fog[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); this.tex(1, this.sh);
    P = this.P.body; gl.useProgram(P.p); this.light(P); if (B.length) this.people(P, B, 0);
    P = this.P.world; gl.useProgram(P.p); this.light(P); for (const s of D) this.item(P, s, s.M);
    const gloss = W.court && (E.wet > 0 || E.gloss) && this.fine;                    // reflections: everyone again, upside down, under a slightly see-through floor
    if (gloss && B.length) { const V = this.VP; const F = mat.id(); F[5] = -1; for (const s of S) if (s.refl) { gl.uniformMatrix4fv(P.u.uVP, false, V); this.item(P, Object.assign({}, s, { two: 1 }), F); } P = this.P.body; gl.useProgram(P.p); this.light(P); this.people(P, B, 1); }
    if (W.court) {
      P = this.P.court; gl.useProgram(P.p); this.light(P); this.tex(0, W.court.tex); this.tex(2, this.asphalt); this.tex(3, this.wearT); gl.uniform3fv(P.u.uCo, W.court.paint); gl.uniform1f(P.u.uWet, E.wet || 0); gl.uniform1f(P.u.uPar, E.parq || 0); gl.uniform1f(P.u.uTime, this.t); gl.uniform4fv(P.u.uFt, this.feet || new Float32Array(48)); gl.uniform1f(P.u.uLay, gloss ? 1 : 0);
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); if (gloss) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } this.go(W.court.m); gl.disable(gl.BLEND);
    }
    P = this.P.world; gl.useProgram(P.p); this.light(P); const back = this.cam.back || 0; for (const s of S) if (!s.late && !(back && s.end === back)) this.item(P, s, I);
    for (const crowd of W.crowds || []) if (crowd.n && !(back && crowd.end === back)) { P = this.P.crowd; gl.useProgram(P.p); this.light(P); gl.uniform1f(P.u.uTime, this.t); gl.uniform1f(P.u.uHype, W.hype || 0); this.tex(0, crowd.tex); gl.disable(gl.CULL_FACE); gl.bindVertexArray(crowd.va); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, crowd.n); }
    gl.disable(gl.CULL_FACE); P = this.P.sky; gl.useProgram(P.p); this.light(P); gl.uniformMatrix4fv(P.u.uIV, false, this.inv(this.VP)); gl.uniform1f(P.u.uGain, E.skyK || 1); this.tex(0, E.sky); gl.bindVertexArray(this.nova); gl.drawArrays(gl.TRIANGLES, 0, 3);
    P = this.P.world; gl.useProgram(P.p); this.light(P); for (const s of S) if (s.late) this.item(P, s, I);
  }
  /* a blur of light where a body was. bones: a copy of the pose he had there */
  echo(m, bones, c, k) { const L = this.el || (this.el = []); L[this.en = (this.en || 0) + 1, this.en - 1] = { m, bones, c, k }; }
  spark(x, y, z, size, r, g, b, a, cell = 0, rot = 0, add = 0, mode = 0, sx = 1) {
    if (this.sn >= this.maxS) return; const d = this.sd; let i = this.sn++ * 12; d[i++] = x; d[i++] = y; d[i++] = z; d[i++] = size; d[i++] = r; d[i++] = g; d[i++] = b; d[i++] = add ? -a : a; d[i++] = rot; d[i++] = cell; d[i++] = sx; d[i] = mode;
  }
  ribbon(pts, r, g, b, add = 1) {
    const e = this.cam.eye, d = this.ld; let last = null;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)], tx = q[0] - o[0], ty = q[1] - o[1], tz = q[2] - o[2], vx = e[0] - p[0], vy = e[1] - p[1], vz = e[2] - p[2];
      let sx = ty * vz - tz * vy, sy = tz * vx - tx * vz, sz = tx * vy - ty * vx; const l = Math.hypot(sx, sy, sz) || 1, w = p[3] / l; sx *= w; sy *= w; sz *= w;
      const A = [p[0] + sx, p[1] + sy, p[2] + sz, p[4], 1], B = [p[0] - sx, p[1] - sy, p[2] - sz, p[4], -1];
      if (last) { if (this.ln + 6 > this.maxL) return; for (const v of [last[0], last[1], A, A, last[1], B]) { const k = this.ln++ * 8; d[k] = v[0]; d[k + 1] = v[1]; d[k + 2] = v[2]; d[k + 3] = r; d[k + 4] = g; d[k + 5] = b; d[k + 6] = add ? -v[3] : v[3]; d[k + 7] = v[4]; } }
      last = [A, B];
    }
  }
  /* sparks, ribbons, shields; then develop the film */
  finish(atlas, bubbles) {
    const gl = this.gl, en = this.en; this.en = 0; if (this.lost || this.skip) return; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (en) { const P = this.P.echo, u = P.u; gl.useProgram(P.p); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.uniformMatrix4fv(u.uVP, false, this.VP); gl.uniform3fv(u.uEye, this.cam.eye); gl.uniform1f(u.uLdr, this.hdr ? 0 : 1); for (let i = 0; i < en; i++) { const e = this.el[i]; gl.uniform4fv(u.uB, e.bones); gl.uniform3fv(u.uC, e.c); gl.uniform1f(u.uK, e.k); this.go(e.m, e.m.body); } }
    gl.disable(gl.CULL_FACE);
    if (bubbles && bubbles.length) { const P = this.P.bubble; gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, this.VP); gl.uniform3fv(P.u.uEye, this.cam.eye); gl.uniform1f(P.u.uTime, this.t); for (const b of bubbles) { gl.uniform4f(P.u.uAt, b.x, b.y, b.z, b.r); gl.uniform3fv(P.u.uSq, b.sq || [1, 1, 1]); gl.uniform3fv(P.u.uC, b.c); gl.uniform1f(P.u.uK, b.k); this.go(this.sphere); } }
    if (this.sn && atlas) { const P = this.P.spark; gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, this.VP); gl.uniform3fv(P.u.uR, this.R); gl.uniform3fv(P.u.uU, this.U); gl.uniform1f(P.u.uLdr, this.hdr ? 0 : 1); this.tex(0, atlas); gl.bindVertexArray(this.sva); gl.bindBuffer(gl.ARRAY_BUFFER, this.sb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.sd, 0, this.sn * 12); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.sn); }
    if (this.ln) { const P = this.P.line; gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, this.VP); gl.bindVertexArray(this.lva); gl.bindBuffer(gl.ARRAY_BUFFER, this.lb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.ld, 0, this.ln * 8); gl.drawArrays(gl.TRIANGLES, 0, this.ln); }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    if (!this.hdr) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.pl.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.DEPTH_TEST); return; }
    const w = this.rw, h = this.rh; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.pic.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.bindVertexArray(this.nova); const E = this.env, us = w / this.sizeW, vs = h / this.sizeH; let P = this.P.bright, src = this.pic; gl.useProgram(P.p); this.tex(0, src.t);
    this.bl.forEach((b, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); this.tex(0, src.t); const a = i ? 1 : us, c = i ? 1 : vs; gl.uniform4f(P.u.uS, (i ? 1 : 1.5) / src.w, (i ? 1 : 1.5) / src.h, a - .5 / src.w, c - .5 / src.h); gl.uniform1f(P.u.uK, i ? 0 : E.knee || 1.1); gl.drawArrays(gl.TRIANGLES, 0, 3); src = b; });
    P = this.P.up; gl.useProgram(P.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = this.bl.length - 1; i > 0; i--) { const s = this.bl[i], d = this.bl[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h); this.tex(0, s.t); gl.uniform4f(P.u.uS, 1 / s.w, 1 / s.h, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h); P = this.P.film; gl.useProgram(P.p); this.tex(0, this.pic.t); this.tex(2, this.bl[0].t); gl.uniform2f(P.u.uS, us, vs); gl.uniform1f(P.u.uInk, this.fine ? .42 : .26); gl.uniform2f(P.u.uE, .9 / w, .9 / h); gl.uniform1f(P.u.uBloom, E.bloom ?? .16); gl.uniform1f(P.u.uExp, E.exp || 1); gl.uniform1f(P.u.uTime, this.t * 61 % 97); gl.uniform1f(P.u.uCold, this.fx.cold); gl.uniform1f(P.u.uHit, this.fx.hit); gl.uniform3fv(P.u.uLift, E.lift || [0, 0, 0]); gl.uniform3fv(P.u.uGain, E.gain || [1, 1, 1]); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST);
  }
}
BP.Renderer = Renderer;
})(window.BP);
