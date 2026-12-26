// Records the ride and plays the best trick back behind the results card.
import {THREE} from './gfx.js';
import {Bike} from './physics.js';
import {clamp,lerp,sstep} from './noise.js';
const V=THREE.Vector3,Q=THREE.Quaternion,SKIP={t:1,o:1,col:1,ev:1};
const snap=x=>{if(x===null||typeof x!=='object')return x;if(x.isVector3||x.isQuaternion)return x.clone();if(Array.isArray(x))return x.map(snap);const r={};for(const k in x){if(typeof x[k]!=='function')r[k]=snap(x[k])}return r};
const bike=b=>{const r={};for(const k of Object.keys(b))if(!SKIP[k]&&typeof b[k]!=='function')r[k]=snap(b[k]);return r};
const mix=(a,b,f)=>{if(typeof a==='number'&&typeof b==='number')return Math.abs(b-a)>2.6?(f<.5?a:b):a+(b-a)*f;if(!a||!b||typeof a!=='object'||typeof b!=='object')return f<.5?a:b;
  if(a.isVector3)return a.clone().lerp(b,f);if(a.isQuaternion)return a.clone().slerp(b,f);if(Array.isArray(a))return a.map((v,i)=>mix(v,b[i],f));const r={};for(const k in a)r[k]=k in b?mix(a[k],b[k],f):a[k];return r};
export class Replay{
  constructor(){this.reset()}
  reset(){this.buf=[];this.t=0;this.t0=0;this.keep=null;this.tail=0}
  push(b,dt){this.t+=dt;const f={t:this.t,b:bike(b)};this.buf.push(f);if(this.tail>0){this.keep.push(f);this.tail-=dt}while(this.buf.length>2&&this.t-this.buf[0].t>9)this.buf.shift()}
  takeoff(){this.t0=this.t-1.15}
  mark(){this.keep=this.buf.filter(f=>f.t>=this.t0);this.tail=.95}
  cut(){this.tail=0}
  get ok(){return!!this.keep&&this.keep.length>30}
  // ---- playback ----
  play(W){this.W=W;this.n=-1;this.next();this.f=Object.create(Bike.prototype);this.f.t=W.T;this.f.o={};this.f.ev=()=>{}}
  next(){this.n++;const K=this.keep;this.p=K[0].t;this.i=0;this.end=K[K.length-1].t;this.spd=1;this.fresh=true;this.spot=this.n%2===0?this.find():null}
  find(){ // a trackside spot with a clear view of the whole jump
    const K=this.keep,T=this.W.T,a=K.filter(f=>f.b.air);if(a.length<20)return null;const m=a[(a.length*.62)|0].b,pts=[];for(let i=0;i<K.length;i+=6)pts.push({x:K[i].b.p.x,y:K[i].b.p.y,z:K[i].b.p.z,s:K[i].b.s});let best=null,bs=1e9;
    const run=T.at(T.CH,m.s)>.05||T.at(T.CH,m.s+8)>.05; // in the bobsled run the only clear view is from inside it
    for(const sd of[-1,1])for(const off of run?[1.5,2.1]:[5.5,7,9])for(const ds of run?[6,10,14,19]:[-3,1,5,9]){const p=T.pos(m.s+ds,m.d+sd*off),x=p.x,z=p.z;T.hint=m.s+ds;const gy=T.height(x,z);let y=run?gy+.75:Math.max(gy+1.5,m.p.y-2.2);let bad=0;for(const q of pts){let blk=0;for(let f=.0;f<.95;f+=.035){const X=lerp(x,q.x,f),Y=lerp(y,q.y+.7,f),Z=lerp(z,q.z,f);T.hint=lerp(m.s+ds,q.s,f);if(T.height(X,Z)+.18>Y||this.W.hit(X,Y,Z)){blk=1;break}}bad+=blk}
      const sc=bad/pts.length*20+(run?Math.abs(ds-12)*.05:Math.abs(off-7)*.1+Math.abs(ds-1)*.05)+Math.max(0,y-gy-4);if(sc<bs){bs=sc;best={x,y,z,bad:bad/pts.length}}}
    return best&&best.bad<.06?best:null}
  step(dt){const K=this.keep;while(this.i<K.length-2&&K[this.i+1].t<=this.p)this.i++;const A=K[this.i],B=K[this.i+1];const f=clamp((this.p-A.t)/Math.max(1e-4,B.t-A.t),0,1);Object.assign(this.f,mix(A.b,B.b,f));this.W.T.hint=this.f.s;
    const want=A.b.air?.34:.8;this.spd+=(want-this.spd)*Math.min(1,dt*5);this.sdt=dt*this.spd;this.p+=this.sdt;this.k=clamp((this.p-K[0].t)/(this.end-K[0].t),0,1);const fr=this.fresh;this.fresh=false;return fr}
  get left(){return(this.end-this.p)/Math.max(.1,this.spd)}
  shot(C,b,rig){const s=this.spot;if(!s)return false;const p=rig.O,t=new V(p.x,p.y,p.z).addScaledVector(b.U,.75);C.position.set(s.x,s.y,s.z);const d=C.position.distanceTo(t);C.up.set(0,1,0);C.lookAt(t);C.fov=clamp(2*Math.atan(1.75/d)*180/Math.PI,14,64);C.rotateY(Math.atan(Math.tan(C.fov*Math.PI/360)*C.aspect*.2));C.updateProjectionMatrix();C.updateMatrixWorld(true);return true}
}
