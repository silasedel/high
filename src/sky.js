import {THREE,tex,bin,bitmap} from './gfx.js';
import {noise2,fbm,sstep,clamp} from './noise.js';
export async function makeSky(renderer,scene,key,info,o){ // o.rot: extra yaw of the sky
  const I=info[key],t=await tex(`assets/sky/${key}.webp`,{srgb:false,mip:false});t.wrapT=THREE.ClampToEdgeWrapping;
  const uni={map:{value:t},scl:{value:I.scale*o.exp},rot:{value:o.rot||0},sunD:{value:new THREE.Vector3(...o.sun)},sunC:{value:new THREE.Vector3(...o.disc)},hz:{value:new THREE.Vector3(...o.haze)},hk:{value:o.hazeK??.5},gr:{value:new THREE.Vector3(...(o.ground||[.12,.13,.08]))},env:{value:0},mul:{value:new THREE.Vector3(...(o.tint||[1,1,1]))}};
  const mat=new THREE.ShaderMaterial({uniforms:uni,side:THREE.BackSide,depthWrite:false,depthTest:true,vertexShader:`varying vec3 vD;void main(){vD=(modelMatrix*vec4(position,0.)).xyz;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(vD,1.);gl_Position=p.xyww;gl_Position.z=p.w*.999999;}`,
    fragmentShader:`varying vec3 vD;uniform sampler2D map;uniform float scl,rot,hk,env;uniform vec3 sunD,sunC,hz,gr,mul;void main(){vec3 d=normalize(vD);float a=atan(d.z,d.x)/6.2831853+.5+rot;float v=acos(clamp(d.y,-1.,1.))/3.14159265/.54;
     vec2 u=vec2(a,min(v,.915));vec3 c=pow(textureLod(map,u,0.).rgb,vec3(2.4))*scl*mul;float s=max(dot(d,sunD),0.);
     c=min(c,vec3(9.))+(env>.5?vec3(0.):sunC*(smoothstep(.99985,.99996,s)*60.+pow(s,900.)*2.5+pow(s,60.)*.22+pow(s,8.)*.05));
     float h=exp(-max(d.y,0.)*mix(14.,5.,hk));c=mix(c,hz,h*hk);if(env>.5)c=mix(c,gr,smoothstep(.02,-.12,d.y));gl_FragColor=vec4(c,1.);}`});
  const m=new THREE.Mesh(new THREE.IcosahedronGeometry(1,4),mat);m.frustumCulled=false;m.renderOrder=1000;m.onBeforeRender=()=>{};
  const es=new THREE.Scene();es.add(m);uni.env.value=1;const pm=new THREE.PMREMGenerator(renderer);const env=pm.fromScene(es,0.0,.1,10);pm.dispose();uni.env.value=0;scene.add(m);scene.environment=env.texture;scene.environmentIntensity=o.envI??1;return{mesh:m,env,uni,tex:t,dispose(){env.dispose();t.dispose();mat.dispose();m.geometry.dispose()}}}
// ---------------- distant terrain from real elevation data ----------------
const FI={alp:{km:26,h:1749.6},des:{km:26,h:1403},mist:{km:16,h:992}};
export class Far{
  static async load(key,track,o){const f=new Far;const F=FI[key];f.F=F;f.h=new Uint16Array((await bin(`assets/far/${key}_h.bin`)).slice(0));const[n,c]=await Promise.all([tex(`assets/far/${key}_n.jpg`,{srgb:false,clamp:true}),tex(`assets/far/${key}_c.webp`,{clamp:true})]);f.n=n;f.c=c;f.sc=o.scale||1;f.fit(track,o);return f}
  raw(e,s){ // metres east / south of the DEM centre
    const N=512,u=(e/(this.F.km*1000)+.5)*(N-1),v=(s/(this.F.km*1000)+.5)*(N-1);const x=clamp(u,0,N-1.001),y=clamp(v,0,N-1.001),i=x|0,j=y|0,a=x-i,b=y-j,h=this.h,k=j*N+i;return((h[k]*(1-a)+h[k+1]*a)*(1-b)+(h[k+N]*(1-a)+h[k+N+1]*a)*b)/8}
  at(x,z){const c=this.cs,s=this.sn,X=(x-this.px)/this.sc,Z=(z-this.pz)/this.sc;return(this.raw(this.ex+c*X-s*Z,this.ez+s*X+c*Z)-this.h0)*this.sc+this.y0}
  fit(T,o){ // find the spot + heading in the real terrain that best follows the trail
    const P=[];for(let s=0;s<=T.len;s+=T.len/24)P.push([T.at(T.cx,s),T.at(T.cz,s),T.at(T.B,s)]);const[mx,mz]=[P[12][0],P[12][1]];let best=1e18;const L=this.F.km*1000*.22;
    for(let a=0;a<24;a++){const an=a/24*Math.PI*2+.01,c=Math.cos(an),s=Math.sin(an);if(o.head!==undefined){let df=Math.abs(((an-o.head)+Math.PI*3)%(Math.PI*2)-Math.PI);if(df>(o.headTol??.6))continue}
      for(let i=-14;i<=14;i++)for(let j=-14;j<=14;j++){const ex=i/14*L,ez=j/14*L;let m=0;const h=P.map(p=>{const X=(p[0]-mx)/this.sc,Z=(p[1]-mz)/this.sc;const v=this.raw(ex+c*X-s*Z,ez+s*X+c*Z)*this.sc-p[2];m+=v;return v});m/=P.length;let e=0;for(const v of h)e+=(v-m)**2;
        // prefer spots with a view: open ahead, high ground on the horizon
        const ah=[600,1200,2000].map(q=>this.raw(ex+c*0+s*q,ez+s*0-c*q)*this.sc-m);e/=P.length;let sc=Math.sqrt(e)+Math.max(0,ah[1]+60)*.25+Math.max(0,ah[0]+60)*.25;if(o.high){const f=this.raw(ex+s*7000,ez-c*7000)*this.sc-m;sc-=clamp(f,-200,1200)*.03}
        if(sc<best){best=sc;this.cs=c;this.sn=s;this.ex=ex;this.ez=ez;this.off=m;this.an=an}}}
    this.px=mx;this.pz=mz;this.h0=this.off/this.sc;this.y0=0;this.score=best}
  mesh(T,o){ // polar grid centred on the trail
    const R=[];let r=120;while(r<this.F.km*430*this.sc){R.push(r);r*=1.034}R.push(this.F.km*430*this.sc);const A=360,n=(A+1)*R.length,pos=new Float32Array(n*3),uv=new Float32Array(n*2),idx=[];let k=0;const L=this.F.km*1000;
    const tl=[];for(let s=0;s<=T.len;s+=30)tl.push([T.at(T.cx,s),T.at(T.cz,s),T.at(T.B,s)]);
    for(const rr of R)for(let a=0;a<=A;a++){const t=a/A*Math.PI*2,x=this.px+Math.cos(t)*rr,z=this.pz+Math.sin(t)*rr;let y=this.at(x,z);let dm=1e9,ni=0;for(let i=0;i<tl.length;i++){const p=tl[i],d=Math.hypot(x-p[0],z-p[1]);if(d<dm){dm=d;ni=i}}let ov=0,la=dm;if(ni<1||ni>tl.length-2){const e=ni<1?tl[0]:tl[tl.length-1],f=ni<1?tl[1]:tl[tl.length-2],l=Math.hypot(e[0]-f[0],e[1]-f[1]),ux=(e[0]-f[0])/l,uz=(e[1]-f[1])/l;ov=Math.max(0,(x-e[0])*ux+(z-e[1])*uz);la=Math.abs((x-e[0])*uz-(z-e[1])*ux)}y-=320*(1-sstep(180,236,ov>0?la:dm))*(1-sstep(104,150,ov));if(rr<4000)y+=fbm(x*.004,z*.004,3)*10*sstep(230,500,dm);
      const X=(x-this.px)/this.sc,Z=(z-this.pz)/this.sc;pos[k*3]=x;pos[k*3+1]=y;pos[k*3+2]=z;uv[k*2]=(this.ex+this.cs*X-this.sn*Z)/L+.5;uv[k*2+1]=(this.ez+this.sn*X+this.cs*Z)/L+.5;k++}
    for(let i=0;i<R.length-1;i++)for(let a=0;a<A;a++){const q=i*(A+1)+a;idx.push(q,q+1,q+A+1,q+1,q+A+2,q+A+1)}
    this.meshAt=(x,z)=>{const dx=x-this.px,dz=z-this.pz,rr=Math.hypot(dx,dz);if(rr<R[0]||rr>R[R.length-2])return null;let lo=0,hi=R.length-1;while(hi-lo>1){const m=(lo+hi)>>1;R[m]<=rr?lo=m:hi=m}const f=(rr-R[lo])/(R[lo+1]-R[lo]);let a=Math.atan2(dz,dx)/(Math.PI*2);if(a<0)a+=1;a*=A;const i=Math.min(A-1,a|0),g=a-i,Y=(u,v)=>pos[(u*(A+1)+v)*3+1];const p=Y(lo,i)*(1-g)+Y(lo,i+1)*g,q=Y(lo+1,i)*(1-g)+Y(lo+1,i+1)*g;return{y:p*(1-f)+q*f,g:Math.abs(q-p)/(R[lo+1]-R[lo])}};
    const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(idx);
    const m=new THREE.ShaderMaterial({fog:true,side:THREE.DoubleSide,uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{nm:{value:null},cm:{value:null},sun:{value:new THREE.Vector3(...o.sun)},sc:{value:new THREE.Vector3(...o.sunC)},am:{value:new THREE.Vector3(...o.amb)},cs:{value:new THREE.Vector2(this.cs,this.sn)},tint:{value:new THREE.Vector3(...(o.tint||[1,1,1]))},forest:{value:o.forest||0},sat:{value:o.sat??1}}]),
      vertexShader:`#include <fog_pars_vertex>
varying vec2 vU;varying vec3 vW;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,fragmentShader:`#include <common>
#include <fog_pars_fragment>
varying vec2 vU;varying vec3 vW;uniform sampler2D nm,cm;uniform vec3 sun,sc,am,tint;uniform vec2 cs;uniform float forest,sat;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 n=texture2D(nm,vU).xyz*2.-1.;n=normalize(vec3(cs.x*n.x+cs.y*n.z,n.y,-cs.y*n.x+cs.x*n.z));vec3 c=texture2D(cm,vU).rgb*tint;c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,sat);float ds=length(vW-cameraPosition);float dt=n2(vW.xz*.11)*.5+n2(vW.xz*.37)*.3+n2(vW.xz*.031)*.4;
 float dk=1.-smoothstep(1500.,6000.,ds);c*=mix(1.,.62+.62*dt,dk);n=normalize(n+vec3(n2(vW.xz*.13)-.5,0.,n2(vW.zx*.13+7.)-.5)*.9*dk*(forest>.5?1.:.55));
 if(forest<.5){float lay=vW.y*.16+n2(vW.xz*.012)*3.+n2(vW.xz*.06)*.7;float st=n2(vec2(lay*2.3,1.7))*.55+n2(vec2(lay*7.,9.1))*.45;float sl=smoothstep(.96,.75,n.y);c*=mix(1.,.62+.76*st,(.35+.65*sl)*dk);float cr=n2(vec2(vW.x+vW.z,vW.x-vW.z)*.05)*n2(vW.xz*.21);c*=1.-.45*sl*dk*smoothstep(.28,.55,cr);n=normalize(n+vec3(n2(vW.xz*.6)-.5,0.,n2(vW.zx*.6+3.)-.5)*.7*dk*smoothstep(700.,100.,ds));}
 if(forest>.5)c=mix(c,c*vec3(1.75,1.12,1.3),(1.-smoothstep(320.,800.,ds))*smoothstep(.02,.06,c.g-c.b));
 float l=max(dot(n,sun),0.);vec3 col=c*(sc*l/PI+am*(.55+.45*n.y));gl_FragColor=vec4(col,1.);
#include <fog_fragment>
}`});m.uniforms.nm.value=this.n;m.uniforms.cm.value=this.c;const M=new THREE.Mesh(g,m);M.frustumCulled=false;M.renderOrder=900;return M}
}
