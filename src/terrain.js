import {THREE,ATM,texArray,noiseTex} from './gfx.js';
import {DS,topU} from './track.js';
import {clamp,lerp,sstep,noise2} from './noise.js';
// Ribbon terrain: rows follow the trail. Inner strip = fine, two outer strips = coarse.
export async function makeTerrain(T,far,o,tick){
  const grp=new THREE.Group,D=T.def,L=T.len,ext=170;
  const [dif,nrm]=await Promise.all([texArray(o.layers.map(n=>`assets/tex/${n}_d.webp`),true),texArray(o.layers.map(n=>`assets/tex/${n}_n.jpg`),false)]);
  const mat=terrainMaterial(T,dif,nrm,o);const mats=[mat];
  // s rows
  const rows=[];{const fine=[];for(const j of T.jumps){fine.push([j.s0-.8,j.s0+1.1])}for(const c of T.cuts)fine.push([c.a-.5,c.a+1.5],[c.b-2,c.b+1]);let s=-ext;while(s<L+ext){rows.push(s);let st=s<-24||s>L+24?1.3:.26;for(const f of fine)if(s>f[0]-.3&&s<f[1])st=.1;s+=st}}
  const inD=[];for(let d=0;d<=5.6;d+=.2)inD.push(d);{let st=.24,d=5.6;while(d<10.4){d+=st;st*=1.13;inD.push(d)}}const inn=[...inD.slice(1).reverse().map(x=>-x),...inD];
  const od=[9.4];{let st=1.0,d=9.4;while(d<262){d+=st;st*=1.105;od.push(d)}}
  od.length=od.findIndex(v=>v>196);od.push(204,214,224,234,241,248,262);
  // the rim tucks under the far mesh along one clean line instead of weaving through its triangles
  const edge=(x,z,ad)=>{const h=far.at(x,z);if(ad<205)return h;const m=far.meshAt&&far.meshAt(x,z);if(!m)return h;return lerp(h,Math.max(h,m.y)+.5,sstep(205,234,ad))-9*sstep(238,262,ad)};
  // the railway keeps its own bed until the rim
  const railK=(x,z)=>{let k=1;for(const r of T.rails)k=Math.min(k,sstep(r.hw,r.hw+16,Math.abs((x-r.x)*r.sn-(z-r.z)*r.cs)));return k};
  const q={};let lx=0,lz=0;
  function strip(S,Dc,CH,lods,drop,flip){const nc=Dc.length,chunks=[];for(let a=0;a<S.length-1;a+=CH){const b=Math.min(S.length-1,a+CH),nr=b-a+1;const N=nr*nc,pos=new Float32Array(N*3),nor=new Float32Array(N*3),td=new Float32Array(N*4);const s0=S[a],cx=T.pos((S[a]+S[b])/2,0,{});const oy=T.at(T.Y,clamp(s0,0,L));
      const sample=(s,d,out)=>{T.pos(s,d,q);const x=q.x,z=q.z;let y=T.H(s,d,x,z,true);const ad=Math.abs(d),ov=Math.max(-s,s-L,0);if(far&&(ad>90||ov>36)){const k=Math.max(sstep(90,235,ad),sstep(36,158,ov))*(1-(1-railK(x,z))*(1-sstep(190,232,ad)));y=lerp(y,edge(x,z,ad),k)}out[0]=x;out[1]=y-drop;out[2]=z};
      const G=[];const p=[0,0,0];for(let i=-1;i<=nr;i++){const si=S[clamp(a+i,0,S.length-1)]+(a+i<0?-.5:a+i>S.length-1?.5:0);const row=new Float32Array((nc+2)*3);for(let j=-1;j<=nc;j++){const dj=j<0?Dc[0]-(Dc[1]-Dc[0]):j>=nc?Dc[nc-1]+(Dc[nc-1]-Dc[nc-2]):Dc[j];sample(si,dj,p);row.set(p,(j+1)*3)}G.push(row)}
      let k=0;for(let i=0;i<nr;i++){const R=G[i+1],Ru=G[i],Rd=G[i+2],s=S[a+i],ss=clamp(s,0,L);const w=T.at(T.W,ss),ch=T.at(T.CH,ss);for(let j=0;j<nc;j++){const c=(j+1)*3;const ax=R[c+3]-R[c-3],ay=R[c+4]-R[c-2],az=R[c+5]-R[c-1],bx=Rd[c]-Ru[c],by=Rd[c+1]-Ru[c+1],bz=Rd[c+2]-Ru[c+2];let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;if(ny<0){nx=-nx;ny=-ny;nz=-nz}const l=1/Math.hypot(nx,ny,nz);
          pos[k*3]=R[c]-cx.x;pos[k*3+1]=R[c+1]-oy;pos[k*3+2]=R[c+2]-cx.z;nor[k*3]=nx*l;nor[k*3+1]=ny*l;nor[k*3+2]=nz*l;td[k*4]=s;td[k*4+1]=Dc[j];td[k*4+2]=o.key==='ice'?w:w-(w+3)*sstep(30,58,Math.max(-s,s-L));td[k*4+3]=ch;k++}}
      const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));g.setAttribute('td',new THREE.BufferAttribute(td,4));
      const lv=lods.map(st=>{const id=[];const rr=[];for(let i=0;i<nr-1;i+=st)rr.push(i);rr.push(nr-1);const cc=[];for(let j=0;j<nc-1;j+=st>1&&Dc.length>50?(st>2?3:2):1)cc.push(j);cc.push(nc-1);for(let i=0;i<rr.length-1;i++)for(let j=0;j<cc.length-1;j++){const A=rr[i]*nc+cc[j],B=rr[i]*nc+cc[j+1],C=rr[i+1]*nc+cc[j],E=rr[i+1]*nc+cc[j+1];if(((i+j)&1)===0)id.push(A,B,C,B,E,C);else id.push(A,B,E,A,E,C)}
        return new THREE.BufferAttribute(N>65535?new Uint32Array(id):new Uint16Array(id),1)});
      g.setIndex(lv[0]);const m=new THREE.Mesh(g,mat);m.position.set(cx.x,oy,cx.z);m.receiveShadow=true;m.castShadow=true;m.renderOrder=500;g.computeBoundingSphere();m.userData={lv,cur:0,s0:S[a],s1:S[b],c:g.boundingSphere.center.clone().add(m.position),r:g.boundingSphere.radius};m.matrixAutoUpdate=false;m.updateMatrix();grp.add(m);chunks.push(m)}return chunks}
  const hAt=(s,d,x,z)=>{let y=T.H(s,d,x,z);const ad=Math.abs(d),ov=Math.max(-s,s-L,0);if(far&&(ad>90||ov>36)){const k=Math.max(sstep(90,235,ad),sstep(36,158,ov))*(1-(1-railK(x,z))*(1-sstep(190,232,ad)));y=lerp(y,edge(x,z,ad),k)}return y};
  const mk=[];const inner=[];const total=Math.ceil(rows.length/64);
  // inner strip, yielding so the loading bar can move
  for(let a=0;a<rows.length-1;a+=64*6){inner.push(...strip(rows.slice(a,Math.min(rows.length,a+64*6+1)),inn,64,[1,2,4],0));tick&&await tick(.7*a/rows.length)}
  const ro=[];for(let s=-ext;s<L+ext;s+=1.25)ro.push(s);const outer=[];
  outer.push(...strip(ro,od,20,[1,2],.05));tick&&await tick(.85);outer.push(...strip(ro,od.map(x=>-x).reverse(),20,[1,2],.05));tick&&await tick(1);
  // caps before the start and beyond the finish: hidden by far terrain + trees
  return{grp,mat,mats,inner,outer,hAt,update(cam){for(const m of inner){const d=Math.max(0,m.userData.c.distanceTo(cam)-m.userData.r),l=d<45?0:d<120?1:2;if(l!==m.userData.cur){m.userData.cur=l;m.geometry.setIndex(m.userData.lv[l])}m.castShadow=d<210}for(const m of outer){const d=Math.max(0,m.userData.c.distanceTo(cam)-m.userData.r),l=d<150?0:1;if(l!==m.userData.cur){m.userData.cur=l;m.geometry.setIndex(m.userData.lv[l])}m.castShadow=d<190}},
    dispose(){for(const m of[...inner,...outer])m.geometry.dispose();mat.dispose();dif.dispose();nrm.dispose()}}}
// macro tint shared by ground + grass so blades melt into the ground
export const MACRO=`uniform sampler2D noiT;vec4 mac(vec2 p){return texture2D(noiT,p*.0047)*.5+texture2D(noiT,p*.019+.37)*.5;}`;
function terrainMaterial(T,dif,nrm,o){
  const m=new THREE.MeshStandardMaterial({roughness:1,metalness:0});m.defines={...m.defines,TERR:1,['LV_'+o.key]:1};
  m.onBeforeCompile=s=>{s.uniforms.dA={value:dif};s.uniforms.nA={value:nrm};s.uniforms.noiT={value:noiseTex()};s.uniforms.wet={value:o.wet||0};s.uniforms.jmp={value:Array.from({length:16},(_,i)=>{const j=T.jumps[i];return j?new THREE.Vector4(j.s0,j.s0+j.xk,j.s0+j.xe,1):new THREE.Vector4(0,0,0,0)})};
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 td;varying vec4 vT;varying vec3 vP,vNw;').replace('#include <begin_vertex>','#include <begin_vertex>\nvT=td;vP=(modelMatrix*vec4(position,1.)).xyz;vNw=normal;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec4 vT;varying vec3 vP,vNw;uniform highp sampler2DArray dA,nA;uniform float wet;${MACRO}
struct Lay{vec3 c;vec3 n;float h;};
vec3 gX,gY;
Lay smp(float l,vec2 u,vec2 gx,vec2 gy){Lay r;r.c=textureGrad(dA,vec3(u,l),gx,gy).rgb;vec4 t=textureGrad(nA,vec3(u,l),gx,gy);r.n=vec3(t.xy*2.-1.,0.);r.h=t.z;return r;}
uniform vec4 jmp[16];vec2 jump(float s){float a=0.,l=0.;for(int i=0;i<16;i++){vec4 j=jmp[i];if(j.w<.5)break;a=max(a,smoothstep(j.x-6.,j.x-3.5,s)*(1.-step(j.x+.05,s)));a=max(a,smoothstep(j.y-.3,j.y+.3,s)*(1.-smoothstep(j.z,j.z+5.,s))*.8);l=max(l,smoothstep(.34,.1,abs(s-j.x+.12)));l=max(l,smoothstep(.3,.08,abs(s-j.y))*.7);}return vec2(a,l);}
// two rotated scales hide tiling
Lay smp2(float l,vec2 u,float k,vec2 gx,vec2 gy){if(k<.12)return smp(l,u,gx,gy);const mat2 R=mat2(.8,-.6,.6,.8);Lay a=smp(l,u,gx,gy);vec2 v=R*u*.37+.31;Lay b=smp(l,v,R*gx*.37,R*gy*.37);float w=smoothstep(.35,.65,k+(b.h-a.h)*.35);a.c=mix(a.c,b.c,w);a.n=mix(a.n,vec3(mat2(.8,.6,-.6,.8)*b.n.xy,0.),w);a.h=mix(a.h,b.h,w);return a;}
Lay xz(float l,float sc,float k){return smp2(l,vP.xz*sc,k,gX.xz*sc,gY.xz*sc);}
Lay tri(float l,vec3 p,vec3 n,float sc,float k){vec3 w=pow(abs(n),vec3(4.));w/=w.x+w.y+w.z;w=max(w-.04,0.);w/=w.x+w.y+w.z;Lay r;r.c=vec3(0.);r.n=vec3(0.);r.h=0.;
 if(w.x>0.){Lay x=smp2(l,vec2(p.z,-p.y)*sc,k,vec2(gX.z,-gX.y)*sc,vec2(gY.z,-gY.y)*sc);r.c+=x.c*w.x;r.h+=x.h*w.x;r.n+=vec3(0.,-x.n.y,x.n.x)*w.x;}
 if(w.y>0.){Lay y=smp2(l,p.xz*sc,k,gX.xz*sc,gY.xz*sc);r.c+=y.c*w.y;r.h+=y.h*w.y;r.n+=vec3(y.n.x,0.,y.n.y)*w.y;}
 if(w.z>0.){Lay z=smp2(l,vec2(p.x,-p.y)*sc,k,vec2(gX.x,-gX.y)*sc,vec2(gY.x,-gY.y)*sc);r.c+=z.c*w.z;r.h+=z.h*w.z;r.n+=vec3(z.n.x,-z.n.y,0.)*w.z;}return r;}
Lay flatL(Lay a){a.n=vec3(a.n.x,0.,a.n.y);return a;}
void mixL(inout Lay a,Lay b,float w){float k=smoothstep(.0,1.,clamp((w*2.-1.)*1.6+.5+(b.h-a.h)*1.1*(1.-abs(w*2.-1.)),0.,1.));a.c=mix(a.c,b.c,k);a.n=mix(a.n,b.n,k);a.h=mix(a.h,b.h,k);}
// ridden-in lines: a few wandering tyre grooves with knob marks
void worn(inout Lay a,float s,float d,float w,float t,float dist,vec3 gn,float dk){float f=1.-smoothstep(26.,60.,dist);if(t<.02||f<=0.)return;
 float c1=w*(.20*sin(s*.093+1.)+.07*sin(s*.31)),c2=c1+.13+.12*sin(s*.17+2.),c3=w*(.42*sin(s*.071+4.)),c4=-c1*.6-.22+.15*sin(s*.23);
 vec4 x=(vec4(d)-vec4(c1,c2,c3,c4))/vec4(.045,.04,.04,.042);vec4 on=vec4(1.,.8,.7,.75)*smoothstep(vec4(.25),vec4(.6),vec4(texture2D(noiT,vec2(s*.013,.1)).r,texture2D(noiT,vec2(s*.013,.35)).g,texture2D(noiT,vec2(s*.013,.6)).r,texture2D(noiT,vec2(s*.013,.85)).g)+.12);
 vec4 e=exp(-x*x)*on;float g=min(1.,e.x+e.y+e.z+e.w);vec4 dv=2.*x*e/vec4(.045,.04,.04,.042);float sl=dot(dv,vec4(.017));vec4 rm=exp(-(abs(x)-1.9)*(abs(x)-1.9)*2.2)*on;float r=min(1.,rm.x+rm.y+rm.z+rm.w);
 vec3 r1=cross(gY,gn),r2=cross(gn,gX);float dt=dot(gX,r1);vec3 gd=(dFdx(d)*r1+dFdy(d)*r2)/(abs(dt)<1e-9?1e-9:dt);gd/=max(length(gd),1e-4);vec3 al=cross(gn,gd);
 float kf=fract(s*17.+abs(fract(d*40.)-.5)*.35),kn=smoothstep(.25,.4,kf)-smoothstep(.75,.9,kf),nr=(1.-smoothstep(5.,11.,dist))*g;
 float band=exp(-pow((d-c1)*1.25,2.));f*=t;a.n*=1.-.5*g*f;a.n+=-gd*sl*f*-.85;a.n+=al*(kf<.5?1.:-1.)*nr*.22*f;
 a.c*=mix(1.,dk,(g*.62+band*.34)*f);a.c*=1.+(r*.16*(1.-g)-kn*nr*.22)*f;}
`).replace('#include <map_fragment>',`
 gX=dFdx(vP);gY=dFdy(vP);vec4 mc=mac(vP.xz);float s_=vT.x,d_=vT.y,ad=abs(d_),ch=vT.w,w_=vT.z;vec3 gn=normalize(vNw);float steep=1.-gn.y;float dist=length(vP-cameraPosition);
 float ed=(mc.b-.5)*.9+(texture2D(noiT,vP.xz*.11).g-.5)*.7;float rgh=.95,spc=0.;Lay G;
${LAYER[o.key]}
 diffuseColor.rgb*=G.c;float cav=smoothstep(.0,.55,G.h);diffuseColor.rgb*=mix(.62,1.,cav);
`).replace('#include <normal_fragment_maps>',`{vec3 wn=normalize(gn+G.n*${(o.nk||1).toFixed(2)}*mix(1.,.35,smoothstep(20.,140.,dist)));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`)
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=rgh;');
    m.userData.shader=s};
  m.customProgramCacheKey=()=>ATM.v+'terr'+o.key;return m}
const LAYER={
alp:`
 float mead=smoothstep(.35,.7,mc.r);
 G=flatL(xz(0.,.42,mc.g));if(dist>18.){Lay f=flatL(xz(0.,.083,mc.b));mixL(G,f,smoothstep(18.,90.,dist)*.8);}G.c=mix(vec3(dot(G.c,vec3(.3,.6,.1))),G.c,.8)*mix(vec3(.62,.98,.4),vec3(.95,1.12,.45),mc.g)*mix(.72,1.08,mc.r);
 {float ts=texture2D(noiT,vP.xz*.31).g,t2=texture2D(noiT,vP.xz*.83+.3).r,t3=texture2D(noiT,vP.xz*vec2(.07,.075)+.6).g;float far=smoothstep(14.,38.,dist);G.c*=mix(1.,(.5+1.0*smoothstep(.25,.72,ts*.6+t2*.4))*mix(.72,1.18,smoothstep(.3,.65,t3)),far*.85);G.n.xz+=(vec2(ts,t2)-.5)*1.1*far*smoothstep(160.,40.,dist);}
 float wB=smoothstep(.55,.85,mc.r+steep*1.4)*.6;if(wB>.005){Lay b=flatL(xz(4.,.35,mc.b));b.c=mix(vec3(dot(b.c,vec3(.33))),b.c,.7)*vec3(.62,.82,.36);mixL(G,b,smoothstep(.55,.85,mc.r+steep*1.4)*.6);}
 float wR=smoothstep(.3,.5,steep+(mc.g-.5)*.16);if(wR>.005){Lay r=tri(2.,vP,gn,.22,mc.g);r.c=mix(vec3(dot(r.c,vec3(.33))),r.c,.35)*vec3(.95,.95,.92);mixL(G,r,smoothstep(.3,.5,steep+(mc.g-.5)*.16));}
 {float t=1.-smoothstep(w_-.55,w_+.55,ad+ed*.8);if(t>.005){Lay a=flatL(xz(1.,.55,mc.g)),b=flatL(xz(3.,.5,mc.r));b.c=mix(b.c,vec3(dot(b.c,vec3(.33)))*vec3(1.05,.86,.66),.6)*.82;mixL(a,b,smoothstep(.45,.85,texture2D(noiT,vP.xz*.05).r)*.46);
  float rut=exp(-pow(ad*1.7,2.));a.c*=mix(vec3(1.),vec3(.88,.84,.8),rut);{vec2 jz=jump(s_);a.c=mix(a.c,a.c*vec3(1.42,1.3,1.14),jz.x);a.n*=1.-.6*jz.x;a.c*=1.-.55*jz.y;}a.c*=mix(.86,1.12,mc.g);a.n*=mix(1.,.55,rut);mixL(G,a,t);rgh=mix(rgh,.88,t*rut);worn(G,s_,d_,w_,t,dist,gn,0.70);}}
 `,
ice:`
 G=flatL(xz(0.,.45,mc.g));if(dist>18.){Lay f=flatL(xz(0.,.09,mc.b));mixL(G,f,smoothstep(18.,90.,dist)*.8);}G.c*=mix(vec3(.9,.78,.62),vec3(1.12,1.,.84),mc.r);
 if(mc.b>.45){Lay b=flatL(xz(1.,.4,mc.b));b.c*=vec3(.82,.8,.75);mixL(G,b,smoothstep(.45,.72,mc.b));}
 if(steep+(mc.g-.5)*.2>.17){Lay r=tri(2.,vP,gn,.3,mc.g);mixL(G,r,smoothstep(.17,.36,steep+(mc.g-.5)*.2)*(1.-step(.5,ch)*step(ad,4.6)));}
 {float t=(1.-smoothstep(w_-.5,w_+.5,ad+ed*.7))*(1.-step(.5,ch));if(t>.005){Lay a=flatL(xz(1.,.6,mc.g));a.c=mix(vec3(dot(a.c,vec3(.33)))*vec3(1.34,.93,.63),a.c,.18)*.6;float rut=exp(-pow(ad*1.7,2.));a.c*=mix(1.,.8,rut);mixL(G,a,t*.96);worn(G,s_,d_,w_,t,dist,gn,0.66);rgh=mix(rgh,.55,t*rut*wet);}}
 vec2 uX=vec2(dFdx(s_),dFdx(varc)*sign(d_)),uY=vec2(dFdy(s_),dFdy(varc)*sign(d_));if(ch>.5){float ax=sign(d_)*varc;float cm=1.-smoothstep(vcm-.06,vcm+.03,varc);vec2 u=vec2(s_,ax);Lay c=smp2(3.,u*.36,mc.g,uX*.36,uY*.36),c2=smp2(4.,u*.3+.2,mc.b,uX*.3,uY*.3);c.n=vec3(0.);c2.n=vec3(0.);mixL(c,c2,smoothstep(.35,.65,mc.r)*.9);
  c.c=mix(vec3(dot(c.c,vec3(.33))),c.c,.55)*vec3(1.02,1.01,.97);
  float jn=abs(fract(s_/3.02)-.5)*3.02;float jt=smoothstep(1.505,1.485,jn);c.c*=mix(.32,1.,jt);
  float st=texture2D(noiT,vec2(s_*.35,ax*.025)).g;float hi=smoothstep(1.3,3.4,varc);c.c*=mix(1.,.52+.75*st,hi*.85);
  float leafy=smoothstep(.62,.36,mc.g+varc*.16);Lay lf=flatL(xz(0.,.55,mc.r));lf.c*=vec3(1.,.85,.66);
  Lay ms=smp2(5.,u*.4,mc.g,uX*.4,uY*.4);ms.n=vec3(0.);ms.c=mix(vec3(dot(ms.c,vec3(.33)))*vec3(1.,1.02,.78),ms.c,.42)*.72;float mo=smoothstep(.5,.72,mc.b*.55+st*.35+smoothstep(vcm-.9,vcm,varc)*.35+smoothstep(.6,0.,abs(varc-1.15))*.12);mixL(c,ms,mo*.92);
  float pud=smoothstep(.56,.7,texture2D(noiT,vP.xz*.045).r)*smoothstep(1.25,.8,varc);float line=exp(-pow(ad*1.35,2.));
  mixL(c,lf,leafy*(1.-line*.8)*smoothstep(2.1,.7,varc));c.c*=mix(1.,.72,wet*(.5+.5*st));c.c*=mix(1.,.74,line*.8);
  rgh=mix(.82,.42,wet*smoothstep(.35,.8,st+line*.35));c.c=mix(c.c,c.c*.45,pud*wet);rgh=mix(rgh,.07,pud*wet);c.h=mix(c.h,.6,pud);
  mixL(G,c,cm);rgh=mix(.95,rgh,cm);}
 `,
des:`
 G=flatL(xz(0.,.4,mc.g));if(dist>18.){Lay f=flatL(xz(0.,.08,mc.b));mixL(G,f,smoothstep(18.,90.,dist)*.8);}G.c*=mix(vec3(.92,.86,.82),vec3(1.1,1.02,.96),mc.r);
 if(mc.b>.42){Lay b=flatL(xz(4.,.36,mc.b));mixL(G,b,smoothstep(.42,.7,mc.b));}
 if(steep+(mc.g-.5)*.12>.1){vec3 p=vP;p.y+=(mc.g-.5)*1.6;Lay r=tri(2.,p,gn,.17,mc.g),r2=tri(3.,p,gn,.11,mc.b);{float k2=smoothstep(.2,.95,mc.r+steep*.3+(r2.h-r.h)*.25)*.8;r2.c*=vec3(.82,.68,.6);r.c=mix(r.c,r2.c,k2);r.n=mix(r.n,r2.n,k2);r.h=mix(r.h,r2.h,k2);}float str=texture2D(noiT,vec2(.13,p.y*.085+mc.r*.05)).r*.6+texture2D(noiT,vec2(.71,p.y*.34)).g*.4;r.c*=mix(vec3(.74,.6,.55),vec3(1.22,1.12,1.02),smoothstep(.25,.75,str));mixL(G,r,smoothstep(.1,.24,steep+(mc.g-.5)*.12));}
 {float t=1.-smoothstep(w_-.55,w_+.6,ad+ed*.8);t*=1.-smoothstep(.45,.7,steep);if(t>.005){Lay a=flatL(xz(1.,.5,mc.g));float rut=exp(-pow(ad*1.5,2.));float jz0=0.;a.c*=mix(vec3(1.04,1.,.96),vec3(1.2,1.12,1.04),rut)*mix(.9,1.12,mc.g);a.n*=mix(1.,.6,rut);{vec2 jz=jump(s_);a.c=mix(a.c,a.c*vec3(1.22,1.16,1.1),jz.x);a.n*=1.-.6*jz.x;a.c*=1.-.5*jz.y;}mixL(G,a,t);worn(G,s_,d_,w_,t*(1.-jz0),dist,gn,.72);}}
 `};
// arc length across the bobsled channel, needed as a varying for the concrete
export function patchChannel(mat,T){const D=T.def;if(!D.chR)return;const f=mat.onBeforeCompile;mat.onBeforeCompile=(s,r)=>{f(s,r);s.uniforms.chP={value:new THREE.Vector4(D.chFlat,D.chR,D.chWall,0)};s.vertexShader=s.vertexShader.replace('varying vec3 vP,vNw;','varying vec3 vP,vNw;attribute vec2 chA;varying float varc,vcm;').replace('vT=td;','vT=td;varc=chA.x;vcm=chA.y;');s.fragmentShader=s.fragmentShader.replace('varying vec3 vP,vNw;','varying vec3 vP,vNw;varying float varc,vcm;')}}
export function channelAttr(T,geo){const D=T.def,td=geo.attributes.td,n=td.count,a=new Float32Array(n*2);for(let i=0;i<n;i++){const s=td.getX(i),d=td.getY(i),ad=Math.abs(d);if(td.getW(i)<.02){a[i*2]=ad;a[i*2+1]=0;continue}const S=clamp(s,0,T.len),k=T.at(T.K,S),hw=D.chWall+(D.wallVar?D.wallVar(s,d,k):0),u=ad-D.chFlat,m=D.chR*.965,ut=topU(D.chR,hw);const arc=q=>q<=0?D.chFlat+q:D.chFlat+D.chR*Math.asin(Math.min(q,m)/D.chR)+Math.max(0,q-m)*3.74;a[i*2]=u<=ut?arc(u):arc(ut)+(u-ut);a[i*2+1]=arc(ut)+.42}geo.setAttribute('chA',new THREE.BufferAttribute(a,2))}
