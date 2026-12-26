// Bike + rider rig: suspension, drivetrain, tricks, two-bone IK, finger-posed gloves, ragdoll crash.
import {THREE,ATM,glb,tex,noiseTex} from './gfx.js';
import {SkeletonUtils} from './skel.js';
import {clamp,lerp,sstep} from './noise.js';
import {WB} from './physics.js';
const V=THREE.Vector3,Q=THREE.Quaternion,M4=THREE.Matrix4,PI=Math.PI,D=PI/180;
const HT=new V(0,.975,-.265),AX=new V(0,.8910065,.4539905),FA=new V(0,.368,-.633),BB=new V(0,.345,.195),MP=new V(0,.435,.15),RA=new V(0,.368,.635);
const GR=new V(.3269,1.0875,-.2520),GD=new V(.98706,.04292,.15450).normalize();
const X=new V(1,0,0),Y=new V(0,1,0),Z=new V(0,0,1);
const bas=(a,b,o=new Q)=>{ // orthonormal frame: x along a, y toward b
  const x=_a.copy(a).normalize(),z=_b.crossVectors(x,b).normalize(),y=_c.crossVectors(z,x);return o.setFromRotationMatrix(_m.makeBasis(x,y,z))};
const _a=new V,_b=new V,_c=new V,_m=new M4;
export const dirtU={fpv:{value:0},dirtA:{value:0},dirtC:{value:new V(.16,.10,.06)},dirtW:{value:0}};
function dirty(m,k=1){m.defines={...m.defines,MASK0:1};m.onBeforeCompile=s=>{Object.assign(s.uniforms,dirtU,{noiT:{value:noiseTex()}});s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vOp;').replace('#include <begin_vertex>','#include <begin_vertex>\nvOp=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vOp;uniform sampler2D noiT;uniform float dirtA,dirtW,fpv;uniform vec3 dirtC;float dk;').replace('#include <map_fragment>',`${m.userData.cut?'if(fpv>.5&&vOp.y>1.0&&abs(vOp.x)<.185)discard;':''}
#include <map_fragment>
{float n=texture2D(noiT,vOp.xy*1.7+vOp.z*.9).g*.55+texture2D(noiT,vOp.zy*6.3+vOp.x*3.).b*.45;float sp=texture2D(noiT,vOp.zy*7.3+vOp.xx*5.1).a*.55+texture2D(noiT,vOp.xy*13.1+vOp.zz*9.7).a*.45;float dst=texture2D(noiT,vOp.xz*1.3+vOp.yy*.8).r;dk=smoothstep(1.02-dirtA*.75,1.2-dirtA*.6,n+.16*(1.-clamp(vOp.y,0.,1.)))*${k.toFixed(2)};dk=max(dk,smoothstep(.86-dirtA*.16,.92-dirtA*.12,sp)*step(.02,dirtA)*${k.toFixed(2)});dk=max(dk,dirtA*.34*smoothstep(.3,.75,dst)*${k.toFixed(2)});diffuseColor.rgb=mix(diffuseColor.rgb,dirtC*(.7+.6*n),dk*.88);}`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,mix(.95,.4,dirtW),dk);').replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor*=1.-dk;')};m.customProgramCacheKey=()=>ATM.v+'dirt'+k+(m.map?1:0)+(m.userData.cut?1:0)+(m.type);return m}
export class Rig{
  static async load(){const[b,r,g,dec,rot,ch]=await Promise.all([glb('bike'),glb('rider'),glb('gloves'),tex('assets/tex/decal.webp'),tex('assets/tex/rotor.webp',{clamp:true}),tex('assets/tex/chain.webp')]);return new Rig(b,r,g,{dec,rot,ch})}
  constructor(b,r,gl,t){
    this.root=new THREE.Group;this.bike=new THREE.Group;this.root.add(this.bike);this.fp=true;
    // --- bike ---
    const B=b.scene.clone(true);const N={};B.traverse(o=>{if(o.name)N[o.name]=o});this.N=N;const seen=new Map;
    B.traverse(o=>{if(!o.isMesh)return;o.castShadow=o.receiveShadow=true;o.frustumCulled=false;const f=m=>{if(seen.has(m))return seen.get(m);let n=m.clone();const k=m.name;if(k==='paint'){n=new THREE.MeshPhysicalMaterial({color:m.color,metalness:m.metalness,roughness:m.roughness,normalMap:m.normalMap,map:m.map,clearcoat:.9,clearcoatRoughness:.09})}
        if(k==='decal'){n.map=t.dec;n.color.set(1,1,1);n.roughness=.35;n.metalness=0}if(k==='rotor'){n.map=t.rot;n.color.set(.8,.8,.82);n.metalness=.9;n.roughness=.3;n.alphaTest=.5;n.side=THREE.DoubleSide;n.transparent=false}
        if(k==='chain'){n.map=t.ch;this.chainT=t.ch;n.color.set(.75,.72,.68);n.metalness=.8;n.roughness=.42;n.alphaTest=.45;n.side=THREE.DoubleSide;n.transparent=false}
        dirty(n,k==='tire'?.75:k==='chain'||k==='rotor'?.3:1);n.name=k;seen.set(m,n);return n};o.material=Array.isArray(o.material)?o.material.map(f):f(o.material)});
    this.rear=new THREE.Group;this.front=new THREE.Group;this.front.position.copy(HT);this.bike.add(this.rear,this.front);
    const low=new THREE.Group;this.low=low;this.front.add(low);const mv=(o,p,off)=>{const w=o.position.clone();o.position.copy(w.sub(off));p.add(o)};
    this.swing=new THREE.Group;this.swing.position.copy(MP);this.rear.add(this.swing);
    mv(N.steer,this.front,HT);mv(N.lowers,low,HT);mv(N.wheelF,low,HT);mv(N.frame,this.rear,new V);mv(N.swingarm,this.swing,MP);mv(N.wheelR,this.swing,MP);
    this.crank=new THREE.Group;this.crank.position.copy(BB);this.rear.add(this.crank);mv(N.crank,this.crank,BB);mv(N.pedalL,this.crank,BB);mv(N.pedalR,this.crank,BB);if(N.chain)mv(N.chain,this.rear,new V);
    // --- rider ---
    this.body=new THREE.Group;this.body.rotation.y=PI;this.root.add(this.body);const S=SkeletonUtils.clone(r.scene);this.body.add(S);this.bn={};this.headM=[];S.traverse(o=>{if(o.isBone)this.bn[o.name]=o;if(o.isMesh){o.castShadow=o.receiveShadow=true;o.frustumCulled=false;const f=m=>{const n=m.clone();n.metalness=Math.min(.1,n.metalness);n.metalnessMap=null;n.userData.cut=m.name==='body';dirty(n,.55);if(m.name==='head'){this.headM.push([o,n])}return n};o.material=Array.isArray(o.material)?o.material.map(f):f(o.material)}});
    this.body.updateWorldMatrix(true,true);this.rest={};this.par={};for(const k in this.bn){const o=this.bn[k];const p=new V,q=new Q,s=new V;o.matrixWorld.decompose(p,q,s);this.rest[k]={p,q,l:o.position.clone().multiplyScalar(.01)};this.par[k]=o.parent.isBone?o.parent.name:null}
    this.wq={};this.wp={};for(const k in this.bn){this.wq[k]=new Q;this.wp[k]=new V}
    this.arm0=this.bn.Hips.parent;this.armI=new M4().copy(this.arm0.matrixWorld).invert();this.armQ=new Q().setFromRotationMatrix(new M4().extractRotation(this.arm0.matrixWorld));
    const R=this.rest,len=(a,b)=>R[a].p.distanceTo(R[b].p);this.L={};for(const s of['Left','Right'])this.L[s]={ua:len(s+'Arm',s+'ForeArm'),fa:len(s+'ForeArm',s+'Hand'),ul:len(s+'UpLeg',s+'Leg'),ll:len(s+'Leg',s+'Foot')};
    // --- gloves ---
    this.hands=[0,1].map(i=>{const m=new THREE.Group;if(i===0)m.scale.x=-1;const h=new THREE.Group;m.add(h);this.root.add(m);const G=SkeletonUtils.clone(gl.scene);h.add(G);const j={};G.traverse(o=>{if(o.isBone)j[o.name]=o;if(o.isMesh){o.castShadow=o.receiveShadow=true;o.frustumCulled=false;o.material=dirty(o.material.clone(),.4);o.material.side=THREE.DoubleSide}});G.updateWorldMatrix(true,true);const inv=new M4().copy(h.matrixWorld).invert();const rest={};for(const k in j){const mm=new M4().multiplyMatrices(inv,j[k].matrixWorld),p=new V,q=new Q,s=new V;mm.decompose(p,q,s);rest[k]={p,q,par:j[k].parent.isBone?j[k].parent.name:null}}return{m,h,G,j,rest,wq:{},open:0,pos:new V,q:new Q}});
    // grip point inside the glove (between palm centre and finger roots)
    const g0=this.hands[1].rest,pm=g0['middle-finger-phalanx-proximal'].p.clone().lerp(g0['ring-finger-phalanx-proximal'].p,.5);this.gripIn=pm.clone().lerp(g0.wrist.p,.14).add(new V(-.030,0,0));this.wristIn=g0.wrist.p.clone();
    this.sm={hy:1.02,lean:0,ch:0,wA:0,yaw:0,sx:0,gf:1,look:0};this.cam={p:new V,q:new Q};this.cq=new Q;this.O=new V;this.OQ=new Q;this.rag=null;this.t=0;this.setFP(true)}
  setFP(f){this.fp=f;dirtU.fpv.value=f?1:0;for(const[o,m]of this.headM){m.colorWrite=!f;m.depthWrite=!f}}
  // --- skeleton helpers (all in chassis space) ---
  put(k,Dq){const b=this.bn[k],r=this.rest[k],pk=this.par[k],w=this.wq[k].copy(Dq).multiply(r.q);if(pk){const pq=this.wq[pk];b.quaternion.copy(pq).invert().multiply(w);this.wp[k].copy(r.l).applyQuaternion(pq).add(this.wp[pk])}else{b.quaternion.copy(this.armQ).invert().multiply(w)}}
  jpos(k){const pk=this.par[k];this.wp[k].copy(this.rest[k].l).applyQuaternion(this.wq[pk]).add(this.wp[pk])}
  hipAt(p){this.wp.Hips.copy(p);this.bn.Hips.position.copy(p).applyMatrix4(this.armI)}
  limb(a,b,c,tgt,pole,p0,l1,l2){ // two-bone IK
    const S=this.wp[a],d=t1.subVectors(tgt,S);let L=d.length();const mx=(l1+l2)*.9985;if(L>mx){L=mx}const u=d.normalize();const cs=clamp((l1*l1+L*L-l2*l2)/(2*l1*L),-1,1),sn=Math.sqrt(1-cs*cs);const pl=t2.copy(pole).addScaledVector(u,-pole.dot(u)).normalize();
    const E=t3.copy(S).addScaledVector(u,l1*cs).addScaledVector(pl,l1*sn);const W=t4.copy(S).addScaledVector(u,L);const R=this.rest;
    bas(t5.subVectors(R[b].p,R[a].p),p0,qa);bas(t5.subVectors(E,S),pl,qb);this.put(a,qc.copy(qb).multiply(qa.invert()));
    bas(t5.subVectors(R[c].p,R[b].p),p0,qa);bas(t5.subVectors(W,E),pl,qb);this.put(b,qd.copy(qb).multiply(qa.invert()));this.wp[c].copy(W);return E}
  fingers(H,grip,lever,spread){const z=H.fz||(H.fz=new V(0,0,1));const F=[['index-finger',.06],['middle-finger',.015],['ring-finger',-.03],['pinky-finger',-.08]];const P=H.wq;const setb=(k,d)=>{const r=H.rest[k];const w=(P[k]||(P[k]=new Q)).copy(d).multiply(r.q);const pq=r.par?(P[r.par]||H.rest[r.par].q):null;if(pq)H.j[k].quaternion.copy(pq).invert().multiply(w)};
    P.wrist=(P.wrist||new Q).copy(H.rest.wrist.q);for(let i=0;i<4;i++){const n=F[i][0];const c=i===0?lever:1;const a=lerp(.16+.05*i,[58,84,48].map(x=>x)[0]*D*(i===0?lerp(.42,1,c):1),grip),b=lerp(.30+.06*i,84*D*(i===0?lerp(.42,1,c):1),grip),e=lerp(.2,46*D*(i===0?lerp(.5,1,c):1),grip);const sp=(1-grip)*spread*F[i][1]*2.6;
      const q0=qa.setFromAxisAngle(X,-sp);P[n+'-metacarpal']=(P[n+'-metacarpal']||new Q).copy(H.rest[n+'-metacarpal'].q);let s=0;for(const[k,v]of[['-phalanx-proximal',a],['-phalanx-intermediate',b],['-phalanx-distal',e]]){s-=v;setb(n+k,qb.setFromAxisAngle(Z,s).multiply(q0))}}
    // thumb folds across under the bar
    const g=grip;setb('thumb-metacarpal',qb.setFromEuler(eu.set(lerp(0,.28,g),lerp(0,.62,g),lerp(0,-.35,g))));setb('thumb-phalanx-proximal',qb.setFromEuler(eu.set(lerp(-.1,-.25,g),lerp(0,1.02,g),lerp(0,-.45,g))));setb('thumb-phalanx-distal',qb.setFromEuler(eu.set(lerp(-.1,-.55,g),lerp(0,1.25,g),lerp(0,-.55,g))))}
  chassis(b,dt){const ex=b.crashed?0:Math.min(b.acc||0,1/240);const tr=c=>Math.min(.2,c*.45);const tF=tr(b.c[0]),tR=tr(b.c[1]),hF=b.c[0]-tF,hR=b.c[1]-tR;this.tF=tF;this.tR=tR;this.h=(hF+hR)/2;const pit=Math.atan((hF-hR)/1.27);{const wl=b.w.length();this.bq=(this.bq||new THREE.Quaternion).copy(b.q);if(wl>1e-4)this.bq.premultiply(qa.setFromAxisAngle(this.wx=(this.wx||new THREE.Vector3).copy(b.w).multiplyScalar(1/wl),wl*ex))}this.OQ.copy(this.bq).multiply(qa.setFromAxisAngle(X,pit));this.O.copy(b.p).addScaledVector(b.v,ex).addScaledVector(b.U,-(WB.hc+WB.c0+WB.rad)+this.h)}
  bikeParts(b,steer,rearA){const f=this.front;f.quaternion.setFromAxisAngle(AX,steer);this.rear.position.set(0,0,0);this.rear.quaternion.identity();if(rearA){this.rear.quaternion.setFromAxisAngle(AX,rearA);this.rear.position.copy(HT).sub(t1.copy(HT).applyQuaternion(this.rear.quaternion))}
    this.low.position.copy(AX).multiplyScalar(this.tF);const an=Math.asin(clamp(this.tR/.485,-.5,.5));this.swing.rotation.x=-an;this.N.wheelF.rotation.x=-b.spin[0]%(2*PI);this.N.wheelR.rotation.x=-b.spin[1]%(2*PI)+an;this.crank.rotation.x=-b.crank;this.N.pedalL.rotation.x=this.N.pedalR.rotation.x=b.crank;if(this.chainT)this.chainT.offset.x=(b.crank*36/(2*PI)/2)%1}
  update(b,dt,o={}){
    this.t+=dt;const m=this.sm,T=b.tr.s,k=(x)=>1-Math.exp(-dt*x);this.chassis(b,dt);
    dirtU.fpv.value=this.fp&&!this.rag?1:0;if(this.rag){this.ragPose(b,dt);return}
    this.root.position.copy(this.O);this.root.quaternion.copy(this.OQ);
    const w=n=>T[n].w,sd=n=>T[n].side||1;
    m.wA+=((b.air?1:0)-m.wA)*k(b.air?9:12);m.ch+=((b.hold?.35+.65*b.charge:0)-m.ch)*k(9);m.lean+=((b.air?0:b.lean)-m.lean)*k(10);m.gf+=(clamp(b.gf,0,4)-m.gf)*k(14);
    const pop=b.popv>0&&b.air?Math.max(0,1-b.airT*2.6):0;
    // --- body targets ---
    const hipY=1.02+.058-this.h;m.hy+=(hipY-m.hy)*k(38);let hy=m.hy-.13*m.ch+.09*pop,hz=.43+clamp(1.02-m.hy,-.05,.3)*.85+.05*m.ch,hx=0,hp=-24-14*m.ch,hr=0,hyaw=0,cp=-55-16*m.ch+20*pop-8*clamp(m.gf-1,0,1.6),cr=0,cy=0,np=6;
    const wa=m.wA*(1-m.ch);cp+=6*wa;
    const brake=b.brk&&!b.air?1:0;m.br=(m.br||0)+(brake-(m.br||0))*k(8);hz+=.07*m.br;cp+=5*m.br;
    // body English on the ground: hips to the outside, torso stays upright, bike leans under you
    const ln=clamp(m.lean,-.9,.9);cr+=ln*.42;hr+=ln*.22;hx+=-ln*.10;cy+=ln*.18;
    let bkP=t6.set(0,0,0),bkE=eB.set(0,0,-ln*.14*(1-m.wA),'YXZ'),steer=clamp(-b.steer*1.25,-.7,.7),rear=0;
    const hF=[0,0],hT=[pL.set(0,0,0),pR.set(0,0,0)],hDf=[fL.set(0,0,-1),fR.set(0,0,-1)],hOp=[0,0];const fF=[0,0],fT=[gL.set(0,0,0),gR.set(0,0,0)],fPt=[0,0];let kneeIn=0;
    const add=(W,f)=>{if(W>.001)f(W)};const H=(i,W,x,y,z,fx,fy,fz,op=1)=>{hT[i].lerp(t7.set(x,y,z),W/Math.max(W,hF[i]+W*.999));hDf[i].lerp(t7.set(fx,fy,fz),W/Math.max(W,hF[i]+W*.999));hF[i]=Math.max(hF[i],W);hOp[i]=Math.max(hOp[i],W*op)};
    const Ft=(i,W,x,y,z,pt=0)=>{fT[i].lerp(t7.set(x,y,z),W/Math.max(W,fF[i]+W*.999));fF[i]=Math.max(fF[i],W);fPt[i]=lerp(fPt[i],pt,W)};
    const wob=Math.sin(this.t*7)*.012,wb2=Math.cos(this.t*5.3)*.014;
    // flips: open up on take-off, tuck through the middle
    const P=b.rot.P+b.rot.CPs,flipR=b.air?clamp(Math.abs(b.w.dot(b.R))/5,0,1):0;m.tk=(m.tk||0)+(flipR-(m.tk||0))*k(6);add(m.tk,W=>{hy-=.05*W;hz+=(P>0?-.06:.08)*W;cp+=(P>0?14:-12)*W;np+=(P>0?-14:10)*W});
    m.mn=(m.mn||0)+((b.man?clamp((b.manA||0)/.5,0,1.2):0)-(m.mn||0))*k(10);add(m.mn,W=>{hz+=.20*W;hy-=.13*W;cp+=-6*W;hp-=8*W;np-=10*W});
    add(w('noh'),W=>{const u=this.fp;cp+=(u?-6:42)*W;hp+=(u?2:12)*W;hz+=(u?.04:-.10)*W;hy+=(u?-.13:.03)*W;const x=u?.60:.80,y=u?1.30:1.52,z=u?-.46:.02,fz=u?-.75:-.25;H(1,W,x+wob,y+wb2,z,.62,.30,fz);H(0,W,x-wb2,y+wob,z,.62,.30,fz);kneeIn+=W;np-=8*W});
    add(w('tuck'),W=>{cp+=-20*W;hp-=10*W;hz-=.02*W;hy+=.08*W;{const u=this.fp;bkP.y+=(u?.03:.16)*W;bkP.z+=(u?-.05:.10)*W;bkE.x+=(u?.36:.62)*W;if(u){hz+=.04*W;hy-=.21*W}}const x=this.fp?.62:.74,y=this.fp?1.28:1.30,z=this.fp?-.42:.52,fz=this.fp?-.7:.5;H(1,W,x,y+wob,z,.68,.22,fz);H(0,W,x,y+wb2,z,.68,.22,fz);kneeIn+=W});
    add(Math.max(w('sup'),w('ind')),W=>{hy+=.36*W;hz+=.44*W;hp=lerp(hp,-84,W);cp=lerp(cp,-80,W);np+=34*W;bkP.y+=.02*W;bkP.z-=.16*W;bkE.x+=.20*W;const i=w('ind')/Math.max(.001,w('sup')+w('ind'));const kk=Math.sin(this.t*6)*.03;Ft(0,W,lerp(-.15,.12,i),1.44+.42*i+kk,1.72-.12*i,1);Ft(1,W,lerp(.15,-.12,i),1.44-.40*i-kk,1.72-.12*i,1)});
    add(w('can'),W=>{const s=sd('can'),i=s>0?0:1;const e=Math.sin(Math.min(1,W)*PI);hx+=.10*s*W;hy+=.10*W;hz+=.06*W;hr+=-.16*s*W;cp+=12*W;Ft(i,W,.60*s,.86+.45*e,-.02,.5);if(W<.9)fT[i].x=lerp(-.1*s,.60*s,W)});
    add(w('nac'),W=>{const s=sd('nac'),i=s>0?1:0;const e=Math.sin(Math.min(1,W)*PI);hx-=.14*s*W;hy+=.13*W;hz+=.05*W;hyaw+=.35*s*W;hr+=.18*s*W;Ft(i,W,-.66*s,.80+.5*e,.62+.35*e,.6);if(W<.9)fT[i].x=lerp(.1*s,-.66*s,W)});
    add(w('nof'),W=>{hy+=.07*W;cp+=10*W;Ft(0,W,-.72,.56+wob*2,.30,.8);Ft(1,W,.72,.56+wb2*2,.30,.8)});
    add(w('hee'),W=>{const e=Math.sin(W*PI),tp=.06+.05*Math.abs(Math.sin(this.t*9))*(W>.9?1:0);hy+=.14*W;hz-=.02*W;hp+=48*W;cp+=36*W;bkP.y-=.12*W;bkP.z-=.05*W;bkE.x-=.10*W;Ft(0,W,-(tp+.46*e+.02),1.22+.12*e,-.66,.3);Ft(1,W,tp+.46*e+.02,1.22+.12*e,-.66,.3)});
    add(w('tob'),W=>{const s=sd('tob'),i=s>0?1:0;bkE.x+=.42*W;bkP.y+=.14*W;steer+=.62*s*W;cy+=-.25*s*W;hy+=.10*W;hz+=.05*W;m.tob=i;H(i,W,0,0,0,0,-.4,-1,.25);m.seat=W});
    if(w('tob')<.001)m.seat=0;
    add(w('xup'),W=>{const s=sd('xup');steer+=1.62*s*W;cy+=-.30*s*W;cp+=2*W;hz-=.06*W;hy+=.05*W;kneeIn+=.7*W});
    add(w('tab'),W=>{const s=sd('tab');bkE.z+=1.28*s*W;bkE.y+=.38*s*W;bkP.x+=.52*s*W;bkP.y+=.52*W;steer+=.85*s*W;hx+=.10*s*W;hy+=.16*W;hz+=.10*W;hyaw+=.30*s*W;hr+=-.30*s*W;cy+=-.15*s*W;cp+=8*W});
    const spinE=n=>{const t=T[n];const r=(t.ang%(2*PI))/(2*PI);return{r,w:t.w}};
    add(T.whip.w,W=>{const t=T.whip,r=t.on?(t.ang%(2*PI))/(2*PI):0;rear=t.on?t.ang*t.dir:0;const off=t.on?sstep(0,.10,r)*(1-sstep(.86,.985,r)):0;const mid=Math.sin(PI*clamp(r,0,1));hy+=.13*mid;hz+=.02*mid;cp-=5*mid;bkP.y-=.10*mid;bkE.x-=.12*mid;const u=.10*Math.sin(2*PI*r);Ft(0,off,-.17+u*.4,.80+.10*mid,.42,.3);Ft(1,off,.17+u*.4,.86+.10*mid,.36,.3)});
    add(T.bar.w,W=>{const t=T.bar,r=t.on?(t.ang%(2*PI))/(2*PI):0;if(t.on)steer+=t.ang*t.dir;const off=t.on?sstep(0,.09,r)*(1-sstep(.88,.99,r)):0;const l=Math.sin(PI*r);cp+=8*l;hz-=.03*l;kneeIn+=.9*W;H(1,off,.40+.10*l,1.24+.06*l,-.14+.04*l,.25,.1,-1,.9);H(0,off,.40+.10*l,1.24+.06*l,-.14+.04*l,.25,.1,-1,.9)});
    // --- bike transform about the rider's core ---
    const pv=t8.set(0,.95,.12);this.bike.quaternion.setFromEuler(bkE);this.bike.position.copy(pv).sub(t1.copy(pv).applyQuaternion(this.bike.quaternion)).add(bkP);if(bkE.z&&!b.air&&!w('tab')){this.bike.position.set(0,0,0)}
    this.steerA=steer;this.bikeParts(b,steer,rear);this.bike.updateMatrix();
    {if(this.fp)hz+=.12*Math.max(w('noh'),w('tuck'))}
    // --- torso ---
    const hips=pv2.set(hx,Math.max(hy,.79),hz);
    const hq=(p,y,r)=>new Q().setFromEuler(new THREE.Euler(p*D,y,r,'YXZ'));
    const solve=()=>{this.hipAt(hips);const q0=hq(hp,hyaw,hr),q1=hq(cp,cy,cr);this.put('Hips',q0);this.put('Spine02',qe.copy(q0).slerp(q1,.35));this.put('Spine01',qe.copy(q0).slerp(q1,.7));this.put('Spine',q1);const lk=clamp(m.look,-.6,.6);const hd=hq(clamp(cp*.12+np-6,-40,40),cy*.3+lk,cr*.25);this.put('neck',qe.copy(q1).slerp(hd,.45));this.put('Head',hd);for(const s of['Left','Right']){this.put(s+'Shoulder',q1);this.jpos(s+'Arm');this.jpos(s+'UpLeg')}};solve();
    // --- hands ---
    const fM=this.front;for(let i=0;i<2;i++){const s=i?1:-1,HN=this.hands[i];
      // grip pose in chassis space, solved for a right hand then mirrored through the group scale
      const g=t1.copy(GR);g.x*=s;g.sub(HT).applyQuaternion(fM.quaternion).add(HT).applyQuaternion(this.bike.quaternion).add(this.bike.position);const dir=t2.copy(GD);dir.x*=s;dir.applyQuaternion(fM.quaternion).applyQuaternion(this.bike.quaternion);
      const fd=t3.set(0,-.60,-.80).applyQuaternion(qa.setFromAxisAngle(AX,steer)).applyQuaternion(this.bike.quaternion);
      // wrists follow the forearm when the bars turn far
      const f=hF[i];if(f<1||m.seat){}
      const mir=v=>{v.x*=s;return v};mir(g);mir(dir);mir(fd);
      const th=t4.copy(dir).negate();fd.addScaledVector(th,-fd.dot(th)).normalize();const n=t5.crossVectors(th,fd);HN.q.setFromRotationMatrix(_m.makeBasis(t6.copy(n).negate(),t7.copy(fd).negate(),t9.copy(th).negate()));
      HN.pos.copy(g).sub(t6.copy(this.gripIn).applyQuaternion(HN.q));
      let op=hOp[i];
      if(f>.001){let tp=t6.copy(hT[i]),fdir=t7.copy(hDf[i]).normalize(),thd=t9.set(-.35,.55,-.75);if(m.seat&&m.tob===i){tp.set(.03,.985,.40).applyQuaternion(this.bike.quaternion).add(this.bike.position);mir(tp);fdir.set(-.55,-.35,-.75).normalize();thd.set(-.2,1,-.1)}
        thd.addScaledVector(fdir,-thd.dot(fdir)).normalize();const nn=t10.crossVectors(thd,fdir);qb.setFromRotationMatrix(_m.makeBasis(nn.clone().negate(),fdir.clone().negate(),thd.clone().negate()));const wr=t11.copy(this.wristIn).applyQuaternion(qb);tp.sub(wr);const e=f*f*(3-2*f);HN.pos.lerp(tp,e);HN.q.slerp(qb,e)}
      HN.h.position.copy(HN.pos);HN.h.quaternion.copy(HN.q);this.fingers(HN,1-op,brake&&i?.75:.0,1);HN.W=(HN.W||new V).copy(this.wristIn).applyQuaternion(HN.q).add(HN.pos);HN.W.x*=s}
    // pull the torso along if an arm would over-reach
    for(let it=0;it<5;it++){let ex=t12.set(0,0,0),c=0;for(const s of['Left','Right']){const W=this.hands[s==='Left'?0:1].W,S=this.wp[s+'Arm'],l=(this.L[s].ua+this.L[s].fa)*.985;const d=t1.subVectors(W,S),L=d.length();if(L>l){const fr=1-hF[s==='Left'?0:1];if(fr>.01){ex.addScaledVector(d,(L-l)/L*fr);c++}}}if(!c)break;hips.add(ex.multiplyScalar(1/c*(c>1?1:.8)));solve()}
    for(const s of['Left','Right']){const i=s==='Left'?0:1,sg=i?1:-1,HN=this.hands[i];const f=hF[i];{const S=this.wp[s+'Arm'],l=(this.L[s].ua+this.L[s].fa)*.995,d=t1.subVectors(HN.W,S),L=d.length();if(L>l){d.multiplyScalar((l-L)/L);HN.W.add(d);d.x*=sg;HN.h.position.add(d)}}const pole=t13.set(sg*lerp(.95,.5,f),lerp(.30,-.75,f)-.3*Math.max(w('sup'),w('ind')),lerp(.55,.45,f));this.limb(s+'Arm',s+'ForeArm',s+'Hand',HN.W,pole,Zp,this.L[s].ua,this.L[s].fa);this.put(s+'Hand',qe.copy(this.wq[s+'ForeArm']).multiply(qa.copy(this.rest[s+'ForeArm'].q).invert()))}
    // --- feet ---
    for(let i=0;i<2;i++){const s=i?'Right':'Left',sg=i?1:-1;const pd=(i?this.N.pedalR:this.N.pedalL).position;const a=t1.copy(pd).applyAxisAngle(X,-b.crank).add(BB);a.x+=sg*.055;a.y+=.142;a.z+=.088;
      if(rear&&fF[i]<1){a.applyQuaternion(this.rear.quaternion).add(this.rear.position)}a.applyQuaternion(this.bike.quaternion).add(this.bike.position);const f=fF[i],e=f*f*(3-2*f);const tg=t14.copy(a).lerp(fT[i],e);
      const kn=pole2.set(sg*lerp(.42-.36*Math.min(1,kneeIn),.35,f),lerp(.25,.35,f),-1);if(w('sup')+w('ind')>.5)kn.set(sg*.1,-1,.2);this.limb(s+'UpLeg',s+'Leg',s+'Foot',tg,kn,Zn,this.L[s].ul,this.L[s].ll);
      const heel=(b.air?2:9)+7*clamp(m.gf-1,0,1.5);const q1=qb.copy(this.bike.quaternion);if(rear)q1.multiply(this.rear.quaternion);q1.multiply(qa.setFromEuler(eu.set(heel*D,-sg*.12,0,'YXZ')));
      qd.copy(this.wq[s+'Leg']).multiply(qc.copy(this.rest[s+'Leg'].q).invert());qd.multiply(qa.setFromAxisAngle(X,-lerp(.1,1.0,fPt[i])));q1.slerp(qd,e);this.put(s+'Foot',q1.clone());this.put(s+'ToeBase',q1)}
    this.head=this.wp.Head}
  // --------------------------------------------------------------------------------- crash
  startRag(b,info,T,hit){ // verlet body + rigid bike
    this.root.position.copy(this.O);this.root.quaternion.copy(this.OQ);const toW=v=>v.clone().applyQuaternion(this.OQ).add(this.O);const J={};for(const n of['Hips','Spine','Head','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','LeftFoot','RightFoot'])J[n]=toW(this.wp[n]);
    const names=Object.keys(J),v=b.v,wv=b.w;const pts={};const im=hit||{};for(const n of names){const p=J[n];const vel=v.clone().add(new V().crossVectors(wv,p.clone().sub(b.p)));vel.addScaledVector(b.U,.7);if(im.stop)vel.multiplyScalar(.25);pts[n]={p,o:p.clone().addScaledVector(vel,-1/240),r:n==='Head'?.15:n.includes('Hand')?.05:n.includes('Foot')?.07:n==='Hips'||n==='Spine'?.15:.075,m:n==='Hips'||n==='Spine'?.35:n==='Head'?.8:1}}
    const C=[],c=(a,d,k=1,mn=0)=>C.push([a,d,J[a].distanceTo(J[d])*(mn||1),k,mn]);c('Hips','Spine');c('Spine','Head',.8);c('Hips','Head',.25);for(const s of['Left','Right']){c('Spine',s+'Arm');c('Hips',s+'Arm',.7);c(s+'Arm',s+'ForeArm');c(s+'ForeArm',s+'Hand');c('Hips',s+'UpLeg');c('Spine',s+'UpLeg',.7);c(s+'UpLeg',s+'Leg');c(s+'Leg',s+'Foot')}c('LeftArm','RightArm');c('LeftUpLeg','RightUpLeg');c('Head','LeftArm',.5);c('Head','RightArm',.5);
    // rest lengths from the skeleton, not from the (possibly stretched) pose
    const R=this.rest;for(const k of C)k[2]=R[k[0]].p.distanceTo(R[k[1]].p);
    const lim=[['LeftHand','Spine',.22],['RightHand','Spine',.22],['LeftFoot','Hips',.32],['RightFoot','Hips',.32],['LeftLeg','RightLeg',.16],['LeftFoot','RightFoot',.14],['LeftLeg','Spine',.34],['RightLeg','Spine',.34],['LeftHand','RightHand',.12]];
    const bw=wv.clone().add(new V((Math.random()-.5)*4,(Math.random()-.5)*4,(Math.random()-.5)*4)),bv=v.clone();if(im.stop)bv.multiplyScalar(-.15);
    this.rag={pts,C,lim,T,t:0,acc:0,bp:this.O.clone().addScaledVector(b.U,.6),bq:this.OQ.clone(),bv,bw,hits:0,snd:[],imp:0,names};this.rearA0=0;this.N.wheelF.userData.w=b.lastW||10}
  ragStep(h){const G=this.rag,T=G.T;let imp=0;const nr=o=>T.normal(o.x,o.z,nn,.2);
    for(const n of G.names){const P=G.pts[n],p=P.p,vx=p.x-P.o.x,vy=p.y-P.o.y,vz=p.z-P.o.z;P.o.copy(p);p.x+=vx*.9995;p.y+=vy*.9995-9.81*h*h;p.z+=vz*.9995}
    for(let it=0;it<5;it++){for(const[a,b,L,k]of G.C){const A=G.pts[a],B=G.pts[b];const d=t1.subVectors(B.p,A.p),l=d.length()||1e-4,e=(l-L)/l*k/(A.m+B.m);A.p.addScaledVector(d,e*A.m);B.p.addScaledVector(d,-e*B.m)}for(const[a,b,L]of G.lim){const A=G.pts[a],B=G.pts[b];const d=t1.subVectors(B.p,A.p),l=d.length()||1e-4;if(l<L){const e=(l-L)/l*.4;A.p.addScaledVector(d,e*.5);B.p.addScaledVector(d,-e*.5)}}
      for(const n of G.names){const P=G.pts[n],p=P.p;const y=T.height(p.x,p.z)+P.r*.8;if(p.y<y){const dp=y-p.y;nr(p);p.x+=nn.x*dp*nn.y;p.y+=dp*nn.y*nn.y+dp*(1-nn.y*nn.y)*.5;p.z+=nn.z*dp*nn.y;if(it===4){const v=t1.subVectors(p,P.o);const vn=v.x*nn.x+v.y*nn.y+v.z*nn.z;imp=Math.max(imp,-vn/h);const tx=v.x-vn*nn.x,ty=v.y-vn*nn.y,tz=v.z-vn*nn.z;const fr=n==='Hips'||n==='Spine'?.035:.06;P.o.x+=tx*fr+Math.min(0,vn)*nn.x*.9;P.o.y+=ty*fr+Math.min(0,vn)*nn.y*.9;P.o.z+=tz*fr+Math.min(0,vn)*nn.z*.9}}}}
    // bike rigid body, contact points in bike space (relative to its centre .6 above the ground line)
    G.bv.y-=9.81*h;for(const c of CPT){const r=t1.copy(c).applyQuaternion(G.bq),w=t2.copy(G.bp).add(r);const y=T.height(w.x,w.z);if(w.y<y){nr(w);const N=t3.set(nn.x,nn.y,nn.z),pen=(y-w.y)*nn.y;const vp=t4.crossVectors(G.bw,r).add(G.bv),vn=vp.dot(N);const rn=t5.crossVectors(r,N),Im=1/16,Ib=1/2.6;const km=Im+rn.lengthSq()*Ib;let j=0;if(vn<0){j=-(1+(vn<-1.5?.32:0))*vn/km*.6;imp=Math.max(imp,-vn*.7)}j+=pen*260*h/km*2;const vt=t6.copy(vp).addScaledVector(N,-vn),vl=vt.length();const J=t7.copy(N).multiplyScalar(j);if(vl>.01)J.addScaledVector(vt,-Math.min(.5*j,vl/km*.5)/vl);G.bv.addScaledVector(J,Im);G.bw.addScaledVector(t8.crossVectors(r,J),Ib);G.bp.addScaledVector(N,pen*.12)}}
    G.bw.multiplyScalar(1-.55*h);if(G.bw.length()>22)G.bw.setLength(22);G.bp.addScaledVector(G.bv,h);const wl=G.bw.length();if(wl>1e-5)G.bq.premultiply(qa.setFromAxisAngle(t1.copy(G.bw).multiplyScalar(1/wl),wl*h)).normalize();G.imp=Math.max(G.imp,imp)}
  ragPose(b,dt){const G=this.rag;G.t+=dt;G.acc+=Math.min(dt,.05);while(G.acc>1/240){this.ragStep(1/240);G.acc-=1/240}
    const p=n=>G.pts[n].p;this.root.position.copy(p('Hips'));this.root.quaternion.identity();const o=this.root.position;
    const loc=n=>p(n).clone().sub(o);this.hipAt(ZERO);const R=this.rest;
    const fr=(a,b1,l,r,q)=>{ // up from a->b1, right from l->r
      const u=loc(b1).sub(loc(a)).normalize(),rt=loc(r).sub(loc(l));rt.addScaledVector(u,-rt.dot(u)).normalize();return q.setFromRotationMatrix(new M4().makeBasis(rt,u,new V().crossVectors(rt,u)))};
    const fr0=(a,b1,l,r,q)=>{const u=R[b1].p.clone().sub(R[a].p).normalize(),rt=R[r].p.clone().sub(R[l].p);rt.addScaledVector(u,-rt.dot(u)).normalize();return q.setFromRotationMatrix(new M4().makeBasis(rt,u,new V().crossVectors(rt,u)))};
    const h=fr('Hips','Spine','LeftUpLeg','RightUpLeg',new Q).multiply(fr0('Hips','Spine','LeftUpLeg','RightUpLeg',new Q).invert()),c=fr('Hips','Spine','LeftArm','RightArm',new Q).multiply(fr0('Hips','Spine','LeftArm','RightArm',new Q).invert());
    this.put('Hips',h);this.put('Spine02',qe.copy(h).slerp(c,.35));this.put('Spine01',qe.copy(h).slerp(c,.7));this.put('Spine',c);
    const hd=c.clone();{const u0=R.Head.p.clone().sub(R.Spine.p).normalize().applyQuaternion(c),u1=loc('Head').sub(loc('Spine')).normalize();hd.premultiply(new Q().setFromUnitVectors(u0,u1))}this.put('neck',qe.copy(c).slerp(hd,.6));this.put('Head',hd);this.hdq=hd;
    for(const s of['Left','Right']){this.put(s+'Shoulder',c);this.jpos(s+'Arm');this.jpos(s+'UpLeg');const i=s==='Left'?0:1;const E=loc(s+'ForeArm'),W=loc(s+'Hand'),S=this.wp[s+'Arm'].clone();let pl=E.clone().sub(S.clone().lerp(W,.5));if(pl.lengthSq()<1e-4)pl.copy(Zp).applyQuaternion(c);this.limb(s+'Arm',s+'ForeArm',s+'Hand',W,pl,Zp,this.L[s].ua,this.L[s].fa);
      const HN=this.hands[i],sg=i?1:-1;const wr=this.wp[s+'Hand'].clone(),el=t1.copy(wr).sub(this.wp[s+'Arm']).normalize();const fd=t2.copy(this.rest[s+'Hand'].p).sub(this.rest[s+'ForeArm'].p).normalize().applyQuaternion(qa.copy(this.wq[s+'ForeArm']).multiply(qb.copy(this.rest[s+'ForeArm'].q).invert()));wr.x*=sg;fd.x*=sg;const th=t3.set(-.3,.4,-.8);const cc=t4.copy(th);cc.addScaledVector(fd,-cc.dot(fd)).normalize();const n=t5.crossVectors(cc,fd);HN.q.setFromRotationMatrix(_m.makeBasis(n.clone().negate(),fd.clone().negate(),cc.clone().negate()));HN.pos.copy(wr).sub(t6.copy(this.wristIn).applyQuaternion(HN.q));HN.h.position.copy(HN.pos);HN.h.quaternion.copy(HN.q);this.fingers(HN,.25,1,1);this.put(s+'Hand',qe.copy(this.wq[s+'ForeArm']).multiply(qa.copy(this.rest[s+'ForeArm'].q).invert()));
      const K=loc(s+'Leg'),Ft=loc(s+'Foot'),U=this.wp[s+'UpLeg'].clone();let kp=K.clone().sub(U.clone().lerp(Ft,.5));const kf=Zn.clone().applyQuaternion(h);if(kp.dot(kf)<.02)kp.addScaledVector(kf,.1);this.limb(s+'UpLeg',s+'Leg',s+'Foot',Ft,kp,Zn,this.L[s].ul,this.L[s].ll);const lq=qd.copy(this.wq[s+'Leg']).multiply(qc.copy(this.rest[s+'Leg'].q).invert()).clone();lq.multiply(qa.setFromAxisAngle(X,-.35));this.put(s+'Foot',lq);this.put(s+'ToeBase',lq)}
    // bike in root space
    this.bike.quaternion.copy(G.bq);this.bike.position.copy(G.bp).sub(o).sub(t1.set(0,.6,0).applyQuaternion(G.bq));this.tF=this.tR=.02;const sp=this.N.wheelF.userData;sp.w*=1-.5*dt;b.spin[0]+=sp.w*dt;b.spin[1]+=sp.w*dt;this.steerA=(this.steerA||0)+((G.st??(G.st=(Math.random()-.5)*2.2))-(this.steerA||0))*Math.min(1,dt*4);this.bikeParts(b,this.steerA,0);this.head=this.wp.Head}
  endRag(){this.rag=null}
}
const CPT=[[0,-.6,-.633],[0,-.32,-.95],[0,-.05,-.72],[0,-.6,.635],[0,-.32,.96],[0,-.05,.72],[.39,.49,-.24],[-.39,.49,-.24],[0,.38,.40],[.2,-.36,.2],[-.2,-.36,.2],[.05,-.23,-.75],[-.05,-.23,-.75]].map(a=>new V(...a));
const ZERO=new V,Zp=new V(0,0,1),Zn=new V(0,0,-1),nn={},eu=new THREE.Euler,eB=new THREE.Euler;const qa=new Q,qb=new Q,qc=new Q,qd=new Q,qe=new Q;
const t1=new V,t2=new V,t3=new V,t4=new V,t5=new V,t6=new V,t7=new V,t8=new V,t9=new V,t10=new V,t11=new V,t12=new V,t13=new V,t14=new V,pole2=new V,pv2=new V,pL=new V,pR=new V,fL=new V,fR=new V,gL=new V,gR=new V;
