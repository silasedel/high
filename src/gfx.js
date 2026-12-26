import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/GLTFLoader.js';
export {THREE};
// ---------- loading ----------
export const load={total:0,done:0,cb:()=>{}};
const buf=new Map();
export async function bin(url){if(buf.has(url))return buf.get(url);load.total++;const p=fetch(url).then(async r=>{if(!r.ok)throw new Error(url+' '+r.status);const b=await r.arrayBuffer();load.done++;load.cb();return b});buf.set(url,p);return p}
export async function bitmap(url,o={}){const b=await bin(url);return createImageBitmap(new Blob([b]),{colorSpaceConversion:'none',premultiplyAlpha:'none',imageOrientation:o.flipY?'flipY':'none'})}
export async function json(url){return JSON.parse(new TextDecoder().decode(await bin(url)))}
export async function tex(url,o={}){const im=await bitmap(url,o);const t=new THREE.Texture(im);t.flipY=false;t.colorSpace=o.srgb===false?THREE.NoColorSpace:THREE.SRGBColorSpace;t.wrapS=t.wrapT=o.clamp?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;t.anisotropy=o.aniso??8;t.generateMipmaps=o.mip!==false;t.minFilter=o.mip===false?THREE.LinearFilter:THREE.LinearMipmapLinearFilter;t.needsUpdate=true;return t}
const glbs=new Map();
export function glb(name){if(!glbs.has(name))glbs.set(name,(async()=>{const b=await bin(`assets/mdl/${name}.bin`);return new Promise((ok,no)=>new GLTFLoader().parse(b.slice(0),'',ok,no))})());return glbs.get(name)}
export async function texArray(urls,srgb,size=1024){const N=urls.length,data=new Uint8Array(size*size*4*N);const cv=new OffscreenCanvas(size,size),cx=cv.getContext('2d',{willReadFrequently:true});
  const ims=await Promise.all(urls.map(u=>bitmap(u)));ims.forEach((im,i)=>{cx.drawImage(im,0,0,size,size);data.set(cx.getImageData(0,0,size,size).data,i*size*size*4);im.close()});
  const t=new THREE.DataArrayTexture(data,size,size,N);t.format=THREE.RGBAFormat;t.type=THREE.UnsignedByteType;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;t.onUpdate=()=>{t.image.data=null;t.onUpdate=null};return t}
// ---------- global shader patches ----------
const C=THREE.ShaderChunk,orig={fpv:C.fog_pars_vertex,fv:C.fog_vertex,fpf:C.fog_pars_fragment,ff:C.fog_fragment,lb:C.lights_fragment_begin};
C.lights_physical_fragment+='\n#ifdef FOLIAGE\nmaterial.specularColor*=.38;material.specularColorBlended*=.38;material.specularF90=.3;\n#endif\n';
const v3=c=>`vec3(${c.map(x=>x.toFixed(5)).join(',')})`;
export const ATM={v:0};const ck0=THREE.Material.prototype.customProgramCacheKey;THREE.Material.prototype.customProgramCacheKey=function(){return ATM.v+ck0.call(this)};
export function setAtmosphere(a){ATM.v++; // a:{sun:[x,y,z],fogC,fogS,A,B,U,maxd}
  C.fog_pars_vertex='#ifdef USE_FOG\nvarying vec3 vFogP;\n#endif';C.fog_vertex='#ifdef USE_FOG\nvFogP=mvPosition.xyz;\n#endif';
  C.fog_pars_fragment=`#ifdef USE_FOG
uniform vec3 fogColor;varying vec3 vFogP;uniform float fogDensity;
vec4 fogOf(vec3 vp,vec3 cam){vec3 fw=(vec4(vp,0.)*viewMatrix).xyz;float fd=length(fw);vec3 dr=fw/max(fd,1e-4);
 float h0=clamp(cam.y-fogDensity,-120.,900.);float k=${a.B.toFixed(5)}*fw.y;float I=abs(k)<.001?1.:(1.-exp(-k))/k;
 float tau=${a.A.toFixed(6)}*exp(-${a.B.toFixed(5)}*h0)*min(I,60.)*fd+${a.U.toFixed(7)}*fd;tau=min(tau,9.);
 float sd=max(dot(dr,${v3(a.sun)}),0.);vec3 c=mix(${v3(a.fogC)},${v3(a.fogS)},${(a.sunMix??.75).toFixed(3)}*pow(sd,${(a.sunPow??6).toFixed(2)}));return vec4(c,1.-exp(-tau));}
#endif`;
  C.fog_fragment=`#ifdef USE_FOG
{vec4 fg=fogOf(vFogP,cameraPosition);
#ifdef FOG_ADD
gl_FragColor.rgb*=1.-fg.a;
#else
gl_FragColor.rgb=mix(gl_FragColor.rgb,fg.rgb,fg.a);
#endif
}
#endif
#ifdef MASK0
gl_FragColor.a=0.;
#endif`;
  const lb=orig.lb,i0=lb.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )');let i1=lb.indexOf('#pragma unroll_loop_end',i0);i1=lb.indexOf('#endif',i1)+6;
  if(i0<0)throw new Error('light chunk changed');
  C.lights_fragment_begin=lb.slice(0,i0)+`
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
{ directLight.color=directionalLights[0].color;directLight.direction=directionalLights[0].direction;directLight.visible=true;float shv=1.;
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 2
 if(receiveShadow){ vec3 a=abs(vDirectionalShadowCoord[0].xyz-.5),b=abs(vDirectionalShadowCoord[1].xyz-.5),c=abs(vDirectionalShadowCoord[2].xyz-.5);
  float ea=max(a.x,a.y),eb=max(b.x,b.y),ec=max(c.x,c.y);
  if(ea<.49&&a.z<.5){shv=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,1.,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
    if(ea>.42&&eb<.49)shv=mix(shv,getShadow(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,1.,directionalLightShadows[1].shadowBias,directionalLightShadows[1].shadowRadius,vDirectionalShadowCoord[1]),(ea-.42)/.07);}
  else if(eb<.49&&b.z<.5){shv=getShadow(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,1.,directionalLightShadows[1].shadowBias,directionalLightShadows[1].shadowRadius,vDirectionalShadowCoord[1]);}
  else if(ec<.49&&c.z<.5){shv=getShadow(directionalShadowMap[2],directionalLightShadows[2].shadowMapSize,1.,directionalLightShadows[2].shadowBias,directionalLightShadows[2].shadowRadius,vDirectionalShadowCoord[2]);shv=mix(shv,1.,smoothstep(.42,.49,ec));}
 }
#endif
#ifdef TERRAIN_SUN
 shv*=TERRAIN_SUN;
#endif
 directLight.color*=shv;
 RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#ifdef FOLIAGE
 { float bk=saturate(dot(-geometryNormal,directLight.direction));float vs=pow(saturate(dot(-geometryViewDir,directLight.direction)),5.);
   reflectedLight.directDiffuse+=directLight.color*material.diffuseColor*vec3(1.15,1.25,.55)*RECIPROCAL_PI*(bk*.55+vs*1.3)*float(FOLIAGE);}
#endif
}
#endif`+lb.slice(i1)}
// ---------- shadow cascades centred on the rider (rotation invariant, so flips never pop) ----------
export class Shadows{
  constructor(scene,sun,color,intensity,o={}){this.dir=new THREE.Vector3(...sun).normalize();this.L=[];const R=o.R||[11,48,190],S=o.S||[2048,2048,2048];this.R=R;this.every=[1,3,11];this.k=0;
    const up=Math.abs(this.dir.y)>.95?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0);this.q=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(this.dir,new THREE.Vector3(),up));this.qi=this.q.clone().invert();
    for(let i=0;i<3;i++){const l=new THREE.DirectionalLight(color,i?0:intensity);if(i)l.intensity=1e-6;l.castShadow=true;const s=l.shadow,c=s.camera;s.mapSize.set(S[i],S[i]);c.left=c.bottom=-R[i];c.right=c.top=R[i];const D=[90,220,520][i];c.near=1;c.far=D*2;l.userData.D=D;s.autoUpdate=false;s.needsUpdate=true;s.bias=[-.00012,-.0003,-.0006][i];s.normalBias=[.018,.06,.3][i];s.radius=[1.6,1.5,1.4][i];c.updateProjectionMatrix();scene.add(l,l.target);this.L.push(l)}}
  update(p,force){this.k++;for(let i=0;i<3;i++){const s=this.L[i].shadow;if(!(force||(this.k%this.every[i])===(i===2?5:i===1?1:0)))continue;s.needsUpdate=true;const v=p.clone().applyQuaternion(this.qi),t=2*this.R[i]/s.mapSize.x;v.x=Math.round(v.x/t)*t;v.y=Math.round(v.y/t)*t;v.applyQuaternion(this.q);this.L[i].target.position.copy(v);this.L[i].position.copy(v).addScaledVector(this.dir,this.L[i].userData.D);this.L[i].updateMatrixWorld();this.L[i].target.updateMatrixWorld()}}
  dispose(){for(const l of this.L){l.shadow.dispose();l.removeFromParent();l.target.removeFromParent()}}
}
// tiling noise texture shared by several shaders
let _nt;export function noiseTex(){if(_nt)return _nt;const N=256,d=new Uint8Array(N*N*4);const per=(sd,f)=>{const g=[];let a=sd;const r=()=>{a=(a*1664525+1013904223)>>>0;return a/4294967296};for(let i=0;i<f*f;i++)g.push(r());return(x,y)=>{x*=f;y*=f;const X=x|0,Y=y|0,u=x-X,v=y-Y,s=t=>t*t*(3-2*t),G=(i,j)=>g[(j%f)*f+(i%f)];return(G(X,Y)*(1-s(u))+G(X+1,Y)*s(u))*(1-s(v))+(G(X,Y+1)*(1-s(u))+G(X+1,Y+1)*s(u))*s(v)}};
  const fb=(sd,f0,o)=>{const L=[...Array(o)].map((_,i)=>per(sd+i*77,f0<<i));return(x,y)=>{let s=0,a=1,t=0;for(const l of L){s+=a*l(x,y);t+=a;a*=.55}return s/t}};const A=fb(1,4,6),B=fb(99,8,5),D=fb(7,32,3),E=fb(55,64,2);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=i/N,y=j/N,k=(j*N+i)*4,st=v=>Math.max(0,Math.min(255,((v-.5)*2.1+.5)*255));d[k]=st(A(x,y));d[k+1]=st(B(x,y));d[k+2]=st(D(x,y));d[k+3]=st(E(x,y))}
  _nt=new THREE.DataTexture(d,N,N);_nt.wrapS=_nt.wrapT=THREE.RepeatWrapping;_nt.magFilter=THREE.LinearFilter;_nt.minFilter=THREE.LinearMipmapLinearFilter;_nt.generateMipmaps=true;_nt.needsUpdate=true;return _nt}
