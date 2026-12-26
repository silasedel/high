// POV action camera (chin mount) and chase camera.
import {THREE} from './gfx.js';
import {clamp,lerp,sstep,noise2} from './noise.js';
const V=THREE.Vector3,Q=THREE.Quaternion,X=new V(1,0,0),Y=new V(0,1,0),Z=new V(0,0,1);
const a=new V,b1=new V,c=new V,q1=new Q,q2=new Q,m=new THREE.Matrix4,ZERO=new V;
const look=(q,f,up)=>q.setFromRotationMatrix(m.lookAt(ZERO,f,up));
export class Cam{
  constructor(){this.c=new THREE.PerspectiveCamera(88,1.6,.045,14000);this.fp=true;this.lx=0;this.ly=0;this.t=0;this.reset()}
  reset(){this.cut=true;this.f=null;this.air=0;this.hl=[0,0];this.sp=null;this.kick={p:0,pv:0,r:0,rv:0,y:0,yv:0};this.dir=null;this.tpq=null;this.side=0;this.roll=0;this.td=0;this.shock=0;this.fk=0;this.fv=0;this.zb=0;this.af=0}
  toggle(){this.fp=!this.fp;this.cut=true}
  land(vn,w){const k=this.kick,e=clamp(vn/9,0,1.3);k.pv-=e*2.3;k.yv-=e*1.6;k.rv+=(Math.random()-.5)*e*2.6*(1+w);this.shock=Math.max(this.shock,e)}
  mouse(dx,dy){this.lx=clamp(this.lx+dx*.0014,-1.1,1.1);this.ly=clamp(this.ly+dy*.0012,-.55,.55);this.lm=.5}
  update(b,rig,T,dt,o={}){this.t+=dt;const C=this.c,k=x=>1-Math.exp(-dt*x),K=this.kick,t=this.t;
    if(this.lm>0)this.lm-=dt;else{this.lx-=this.lx*k(this.fp?2.6:1.4);this.ly-=this.ly*k(this.fp?2.6:1.4)}
    for(let i=0,h=dt/4;i<4;i++){K.pv+=(-260*K.p-19*K.pv)*h;K.p+=K.pv*h;K.rv+=(-190*K.r-15*K.rv)*h;K.r+=K.rv*h;K.yv+=(-300*K.y-22*K.yv)*h;K.y+=K.yv*h;this.fv+=(-70*this.fk-11*this.fv)*h;this.fk+=this.fv*h}this.af+=((b.air&&b.airT>.35?sstep(.35,1.6,b.airT):0)-this.af)*k(b.air?2.2:7);this.shock*=Math.exp(-dt*5);
    const v=b.speed(),n=(f,s)=>noise2(t*f,s);
    const rough=b.air?0:clamp((Math.abs(b.cv[0])+Math.abs(b.cv[1]))*.16,0,1.2)*sstep(1,6,v);this.rg=(this.rg||0)+(rough-(this.rg||0))*k(16);const wind=Math.min(1,(v/21)**2);
    const jit=this.rg*.012+wind*.0042+this.shock*.016+(b.brk&&!b.air?.0025:0);
    const sP=n(17,3)*jit+n(6,9)*jit*.8,sY=n(15,21)*jit*.7+n(4,33)*wind*.006,sR=n(13,45)*jit*1.1;
    if(this.fp)this.pov(b,rig,T,dt,k,v,sP+K.p,sY,sR+K.r);else this.chase(b,rig,T,dt,k,v,sP*.5+K.p*.35,sY*.5,sR*.3,o);
    C.updateProjectionMatrix();C.updateMatrixWorld(true);const cut=this.cut;this.cut=false;return cut}
  pov(b,rig,T,dt,k,v,sP,sY,sR){const C=this.c,K=this.kick;
    const as=C.aspect;C.fov=clamp(as>1.45?97:97+(1.45-as)*22,62,114)+sstep(6,24,v)*7+this.af*4+this.fk;
    if(rig.rag){const h=a.copy(rig.head).applyQuaternion(rig.root.quaternion).add(rig.root.position);q2.copy(rig.hdq);
      // tumble with the helmet, but never stare straight into the dirt
      {const f=new V(0,0,-1).applyQuaternion(q2),lim=-.42;if(f.y<lim){const g=new V(f.x,0,f.z);const vd=c.set(b.v.x,0,b.v.z);if(vd.lengthSq()>.04)g.addScaledVector(vd.normalize(),clamp((-f.y-.4)*1.5,0,.9));if(g.lengthSq()<1e-4)g.set(0,0,-1);g.normalize().multiplyScalar(Math.sqrt(1-lim*lim)).setY(lim);q2.premultiply(q1.setFromUnitVectors(f,g))}}
      if(this.cut||!this.rq){this.rq=this.cut?q2.clone():C.quaternion.clone();this.rp=new V;this.rl=0}this.rq.slerp(q2,k(9));this.rl=Math.min(1,this.rl+dt*9);
      // the lens rides on the helmet and stays in front of the body, whichever way it looks
      const off=b1.set(0,.08,-.30*this.rl).applyQuaternion(this.rq);this.rp.lerp(off,this.cut?1:k(24));h.add(this.rp);const gy=T.height(h.x,h.z)+.26;this.rg0=Math.max(gy-h.y,0);h.y+=this.rg0;
      C.position.copy(h);C.quaternion.copy(this.rq).multiply(q1.setFromEuler(new THREE.Euler(sP-.12,sY,sR)));this.f=null;return}
    this.rq=null;
    const hd=a.copy(rig.head);hd.x*=.45;hd.y-=.01;hd.z+=.02;hd.z=clamp(hd.z,.02,.16);{const S=b.tr.s;hd.y=clamp(hd.y+.15*Math.max(S.noh?S.noh.w:0,S.tuck?S.tuck.w:0),1.36,1.62)}if(!this.sp)this.sp=hd.clone();this.sp.x+=(hd.x-this.sp.x)*k(9);this.sp.y+=(hd.y-this.sp.y)*k(30);this.sp.z+=(hd.z-this.sp.z)*k(9);
    C.position.copy(this.sp);C.position.y+=K.y*.35;C.position.applyQuaternion(rig.OQ).add(rig.O);
    // ground: eyes on the line ahead, horizon mostly level
    const La=clamp(v*.62,4,13),p=T.pos(b.s+La,b.d*.7);const ty=T.H(b.s+La,b.d*.7);const F=b.F;
    c.set(p.x-b.p.x,ty+.9-b.p.y,p.z-b.p.z).normalize();const rev=b.rev||F.dot(c)<.1;const g=b1.copy(F);if(!rev)g.lerp(c,b.air?.25:.42);g.normalize();
    if(!this.f)this.f=g.clone();this.f.lerp(g,k(b.air?11:9.5)).normalize();if(this.f.lengthSq()<.5)this.f.copy(g);
    this.roll+=((b.air?0:b.lean)-this.roll)*k(8);
    const turned=Math.abs(b.rot.P)+Math.abs(b.rot.Y)+b.rot.C;const tgt=(b.air&&(turned>.18||Math.abs(b.w.dot(b.R))>1.2))||b.rev||rev||b.fx>=.5?1:0;const zn=b.fx>=.5?T.zones[Math.round(b.fx)-1]:null;this.zb+=((zn?1:0)-this.zb)*k(zn?7:5);if(zn)this.zt=zn.type==='loop'?.30:.12;this.air+=(tgt-this.air)*k(tgt?11:6.5);if(this.air<.004&&!tgt)this.air=0;
    look(q1,this.f,Y);q1.multiply(q2.setFromAxisAngle(Z,-this.roll*.52)).multiply(q2.setFromAxisAngle(X,-.30));
    if(this.air>0){const qa=new Q().copy(rig.OQ).multiply(q2.setFromAxisAngle(X,-.33+this.zb*(this.zt||0)));let hx=0,hy=0;const pr=b.pred;
      if(b.air&&pr&&turned>.6){const d=new V(pr.p.x-b.p.x,pr.p.y-1-b.p.y,pr.p.z-b.p.z).normalize().applyQuaternion(qa.clone().invert());const w=sstep(-.5,.35,-d.z);hx=clamp(Math.atan2(-d.x,Math.max(.25,-d.z)),-.5,.5)*w;hy=clamp(Math.atan2(d.y,Math.max(.25,-d.z)),-.42,.5)*w}
      this.hl[0]+=(hx-this.hl[0])*k(5);this.hl[1]+=(hy-this.hl[1])*k(5);qa.multiply(q2.setFromAxisAngle(Y,this.hl[0])).multiply(q2.setFromAxisAngle(X,this.hl[1]));q1.slerp(qa,this.air)}else this.hl[0]=this.hl[1]=0;
    // the head follows what the body is doing, so you see the trick
    {const S=b.tr.s,w=k=>S[k]?S[k].w:0,D=.44*w('can')+.42*w('nac')+.50*w('nof')+.10*w('noh')+.12*w('tob')+.10*w('whip')+.05*w('bar');const sg=k=>S[k]?(S[k].dir||1):1;const Y0=.16*w('nac')*sg('nac')-.16*w('can')*sg('can');const left=b.pred?b.pred.t:9,o=b.air?sstep(.12,.5,left):0;this.tl=(this.tl||0)+(D*o-(this.tl||0))*k(7);this.ty=(this.ty||0)+(Y0*o-(this.ty||0))*k(7)}
    q1.multiply(q2.setFromEuler(new THREE.Euler(sP-this.ly-this.tl,sY-this.lx+this.ty,sR,'YXZ')));C.quaternion.copy(q1)}
  chase(b,rig,T,dt,k,v,sP,sY,sR,o){const C=this.c;const as=C.aspect;C.fov=clamp(as>1.45?58:58+(1.45-as)*20,50,95)+sstep(5,24,v)*13+this.af*4+this.fk*.8;const rag=rig.rag;
    const P=rag?a.copy(rig.root.position):a.copy(rig.O).addScaledVector(b.U,.95);
    const h=b1.set(b.v.x,0,b.v.z);if(rag||h.length()<1.2){if(this.dir)h.copy(this.dir).setY(0);else h.set(b.F.x,0,b.F.z)}h.normalize();
    if(!this.dir){this.dir=h.clone();this.dy=0;this.tp=P.clone()}
    if(!rag){const p=T.pos(b.s+6,b.d*.6);c.set(p.x-b.p.x,0,p.z-b.p.z).normalize();h.lerp(c,.3).normalize()}
    this.dir.lerp(h,k(b.air?2.4:4.2)).normalize();const sl=rag?-.1:clamp(b.v.y/Math.max(5,v),-.75,.35);this.dy+=(sl-this.dy)*k(b.air?1.6:3.2);
    this.tp.x+=(P.x-this.tp.x)*k(26);this.tp.z+=(P.z-this.tp.z)*k(26);this.tp.y+=(P.y-this.tp.y)*k(rag?10:b.air?20:15);
    const turned=Math.abs(b.rot.P)+Math.abs(b.rot.Y)+b.rot.C;this.side+=(((b.air&&b.airT>.12?.42:0)+(rag?.8:0)+(o.orbit||0))-this.side)*k(b.air?1.5:1.1);
    const yaw=-this.lx*1.6+this.side,cs=Math.cos(yaw),sn=Math.sin(yaw);const dx=this.dir.x*cs-this.dir.z*sn,dz=this.dir.x*sn+this.dir.z*cs;
    this.td+=((b.air?5.1:4.15)+v*.028+(rag?.6:0)-this.td)*k(this.cut?999:2.2);const D=this.td*(o.dist||1),H=1.12+(this.ly*2.2)+(o.h||0);
    const w=c.set(this.tp.x-dx*D,this.tp.y+H-this.dy*D*.86,this.tp.z-dz*D);
    let gy=-1e9;for(const f of[0,.25,.5]){const x=lerp(w.x,this.tp.x,f),z=lerp(w.z,this.tp.z,f);const y=T.height(x,z)+.55*(1-f);gy=Math.max(gy,(y-f*this.tp.y)/(1-f))}
    if(this.cut||this.cy===undefined)this.cy=Math.max(w.y,gy);const want=Math.max(w.y,gy);this.cy+=(want-this.cy)*k(want>this.cy?14:6);this.cy=Math.max(this.cy,T.height(w.x,w.z)+.4);w.y=this.cy;C.position.copy(w);
    const tx=new V(this.tp.x+this.dir.x*1.1,this.tp.y+.22+this.dy*.8,this.tp.z+this.dir.z*1.1).sub(w).normalize();look(q1,tx,Y);this.roll+=((b.air||rag?0:b.lean)-this.roll)*k(5);q1.multiply(q2.setFromEuler(new THREE.Euler(sP,sY,sR-this.roll*.10)));C.quaternion.copy(q1);
    // on the loop and in the pipe the camera follows along the surface itself
    const z=!rag&&b.fx>=.5?T.zones[Math.round(b.fx)-1]:null;if(z){const L=z.type==='loop',o1=this.zo||(this.zo={});if(!this.zw){this.zw=1;this.zv=b.zv;this.zn=new V(0,1,0)}this.zv+=(b.zv-this.zv)*k(L?6:5.5);const back=L?3.9:4.4;z.at(b.zu-back,this.zv,o1);const up=new V(o1.nx,o1.ny,o1.nz),hh=(L?2.15:1.55)+this.ly;const p=new V(o1.px,o1.py,o1.pz).addScaledVector(up,hh);z.at(b.zu+1.3,b.zv,o1);const aim=new V(o1.px+o1.nx*1.0,o1.py+o1.ny*1.0,o1.pz+o1.nz*1.0).sub(p).normalize();up.lerp(new V(b.gn.x,b.gn.y,b.gn.z),.5).normalize();this.zp=p;this.zq=look(this.zq||new Q,aim,up).clone().multiply(q2.setFromAxisAngle(Y,-this.lx*.6))}else this.zw=0;
    this.zc=(this.zc||0)+((z?1:0)-(this.zc||0))*k(z?6:4.5);if(this.cut)this.zc=z?1:0;if(this.zc>.004&&this.zp){if(!z){this.zp.addScaledVector(b.v,dt)}const e=this.zc*this.zc*(3-2*this.zc);C.position.lerp(this.zp,e);C.quaternion.slerp(this.zq,e)}}
}
