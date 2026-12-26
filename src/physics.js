// Bike + rider dynamics. The rigid "core" is the rider/bike centre of mass; each wheel hangs from it on a
// long virtual spring = fork/shock travel in series with the rider's legs. DOM-free so it can be tested in node.
import {Vector3 as V,Quaternion as Q} from '../lib/three.core.js';
import {clamp,lerp,sstep} from './noise.js';
import {TrickState} from './tricks.js';
export const HZ=240,H=1/HZ,g=9.81;
export const WB={f:-.633,r:.635,rad:.368,hc:.60,c0:.106,cmax:.52};
const M=95,K=M*g/2/WB.c0,I=15;
const SURF=[ // grip, rolling, roughness  : dirt, hardpack, concrete, wood, grass/loose
  {mu:1.0,rr:.016},{mu:1.05,rr:.013},{mu:1.02,rr:.010},{mu:.98,rr:.012},{mu:.72,rr:.045}];
const t1=new V,t2=new V,t3=new V,n=new V,tf=new V,tr=new V,qa=new Q,hub=new V,nn={},lo={};
export class Bike{
  constructor(track,opt={}){this.t=track;this.o={assist:.6,airAssist:1,mu:1,...opt};this.p=new V;this.v=new V;this.q=new Q;this.w=new V;this.R=new V;this.U=new V;this.F=new V;
    this.c=[WB.c0,WB.c0];this.cv=[0,0];this.on=[true,true];this.tr=new TrickState;this.col=null;this.ev=()=>{};this.spin=[0,0];this.crank=0;this.cad=0;this.gp=new V;this.hub=[new V,new V];this.gn=new V(0,1,0);this.reset(4,0,0)}
  reset(s,v=0,d=0){const T=this.t,p=T.pos(s,d);T.hint=s;const psi=T.at(T.psi,clamp(s,0,T.len));const y=T.H(s,d);T.normal(p.x,p.z,nn,.5);
    n.set(nn.x,nn.y,nn.z);tf.set(Math.sin(psi),0,-Math.cos(psi));tf.addScaledVector(n,-tf.dot(n)).normalize();const u=t1.copy(n).multiplyScalar(.6).add(t2.set(0,.4,0));u.addScaledVector(tf,-u.dot(tf)).normalize();tr.crossVectors(tf,u);
    basis(this.q,tr,u,tf);this.axes();this.p.set(p.x,y,p.z).addScaledVector(this.U,WB.hc+WB.rad);this.v.copy(tf).multiplyScalar(v);this.w.set(0,0,0);this.c=[WB.c0,WB.c0];this.cv=[0,0];
    this.air=false;this.airT=0;this.tOff=0;this.steer=0;this.lat=0;this.charge=0;this.hold=false;this.popT=0;this.late=0;this.crashed=false;this.tr.hard();this.rev=0;this.revDir=1;this.rot={P:0,Y:0,C:0,CP:0,CY:0,CPs:0};this.s=s;this.d=d;this.slip=0;this.brk=0;this.ped=0;this.acc=0;this.gf=1;this.surf=T.surf(s,d);this.nT=0;this.flip=0;this.settle=0;this.maxH=0;this.ltime=0;this.lean=0;this.time=0;this.lastLand=null;this.pred=null;this.predT=0;this.popv=0;this.wob=0;this.man=0;this.wr=0;this.wg=0;this.manA=0;this.manS=0;this.manT=0;this.fx=0;this.zu=this.zv=this.zs=this.zl=this.zm=this.zn=this.zt=0;this.ex=this.ey=this.ez=0;this.fa=0;this.pump=0;this.pumpE=0;this.brS=0}
  axes(){this.R.set(1,0,0).applyQuaternion(this.q);this.U.set(0,1,0).applyQuaternion(this.q);this.F.set(0,0,-1).applyQuaternion(this.q)}
  speed(){return this.v.length()}
  step(dt,inp){this.acc+=dt;let k=0;while(this.acc>=H&&k<14){this.sub(H,inp);this.acc-=H;k++;if(this.crashed)break}if(k>=14)this.acc=0}
  wheel(i,h){ // returns needed compression along the body up axis
    const T=this.t,z=i?WB.r:WB.f;hub.copy(this.p).addScaledVector(this.U,-(WB.hc+WB.c0)).addScaledVector(this.F,-z);
    const fx=this.F.x,fz=this.F.z,fl=Math.hypot(fx,fz)||1,r=WB.rad;T.hint=this.s;let m=-1e9;
    for(const o of ROFF){const x=hub.x+fx/fl*o,zz=hub.z+fz/fl*o,y=T.height(x,zz)+Math.sqrt(r*r-o*o);if(y>m)m=y}
    T.normal(hub.x,hub.z,nn,.16);const un=Math.max(.35,this.U.y+0*(this.U.x*nn.x+this.U.z*nn.z));
    // account for slope across the sampled column (circle on a plane)
    const need=(m-hub.y)*nn.y/Math.max(.3,this.U.x*nn.x+this.U.y*nn.y+this.U.z*nn.z)+(1-nn.y)*r*.0;
    this.hub[i].copy(hub);this._n=nn;return need}
  sub(h,inp){
    const T=this.t,B=this;B.time+=h;T.loc(B.p.x,B.p.z,lo,B.s);B.s=lo.s;B.d=lo.d;
    if(B.fx)return B.zone(h,inp);
    if(!B.air)for(let i=0;i<T.zones.length;i++){const z=T.zones[i];if(z.type==='loop'?(B.s>=z.a-.9&&B.s<z.a+.4&&Math.abs(B.d)<2.2):(B.s>=z.a-.9&&B.s<z.b-1&&Math.abs(B.d)<z.R*.96)){B.enter(z,i);return B.zone(h,inp)}}
    {const f=T.flex,q=f.br;if(q){const on=B.s>q.a&&B.s<q.b;B.fa+=((on?clamp(B.air?0:B.gf,0,2.6):0)-B.fa)*Math.min(1,h*(on?7:2.5));f.a=B.fa;f.t=B.time;if(on||B.fa<.02)f.s=B.s;if(on&&!B.air)B.brS=1;else if(B.brS&&B.s>q.b){B.brS=0;B.ev('bridge',{})}}}
    const spd=B.v.length();
    // --- wheels ---
    let N=0,ct=0,pt=0;const F=[0,0],NN=B._nn||(B._nn=[new V,new V]);
    for(let i=0;i<2;i++){const need=B.wheel(i,h);NN[i].set(nn.x,nn.y,nn.z);const prev=B.c[i];let c=prev-3.2*h;c=Math.max(c,0);if(need>c){c=need;B.on[i]=true}else B.on[i]=need>-.004&&prev<=.004;
      if(B.on[i]){let cv=clamp((c-prev)/h,-6,9);B.cv[i]+=(cv-B.cv[i])*.5;const x=c/WB.cmax;
        let f=K*c*(1+1.1*x*x)+(B.cv[i]>0?860+500*x:620)*B.cv[i];if(c>WB.cmax)f+=70000*(c-WB.cmax);if(B.hold&&!B.air)f-=K*.05;f=clamp(f,0,26000);F[i]=f;N+=f;ct++}
      else B.cv[i]*=.8;
      B.c[i]=Math.min(c,WB.cmax+.05)}
    B.ct=ct;B.N=N;
    if(ct){n.set(0,0,0);for(let i=0;i<2;i++)if(B.on[i])n.addScaledVector(NN[i],F[i]+50);n.normalize();B.gn.lerp(n,.25).normalize()}
    // penetration safety
    const gf=N/(M*g);B.gf+=(gf-B.gf)*Math.min(1,h*40);
    if(ct)B.tOff=0;else B.tOff+=h;
    // --- take-off / landing bookkeeping ---
    if(!B.air&&B.tOff>.05){B.air=true;B.airT=B.tOff;B.rot={P:0,Y:0,C:0,CP:0,CY:0,CPs:0};B.tr.reset();B.takeS=B.s;B.takeY=B.p.y;B.maxH=0;B.pred=null;B.predT=0;B.late=B.hold?.13:0;B.flip=0;if(B.man){B.endMan(true);B.w.multiplyScalar(.5)}{const c=!(B.popv>.5);B.hf=c&&inp.fwd;B.hb=c&&inp.back;B.hs=c&&Math.abs(inp.steer||0)>.12?Math.sign(inp.steer):0}B.ev('takeoff',{v:spd,pop:B.popv})}
    if(B.air)B.airT+=h;
    if(B.air&&ct){B.land(ct);if(B.crashed)return}
    // --- preload & pop ---
    if(inp.jump){if(!B.hold&&!B.air){B.hold=true;B.charge=0}if(B.hold)B.charge=Math.min(1,B.charge+h/.34)}
    else if(B.hold){B.hold=false;const e=.45+.55*B.charge;if(!B.air||B.late>0){const lip=B.air?0:B.lipT();const snap=B.charge>.6&&(lip>0&&lip<.13||B.air&&B.late>.06);const pv=2.75*e*(B.air&&!snap?.6:1)*(snap?1.2:1);B.snap=snap?1:0;const up=t1.copy(B.gn).multiplyScalar(.75);up.y+=.25;up.normalize();B.popv=pv;B.popN=(B.popN||new V).copy(up);B.popT=.055;B.hf=B.hb=false;B.hs=0;B.ev('pop',{e,snap})}B.charge=0;B.late=0}
    if(B.late>0)B.late-=h;
    if(B.popT>0){B.v.addScaledVector(B.popN,B.popv*h/.055);B.popT-=h}else if(!B.air&&B.tOff===0)B.popv=0;
    // --- forces ---
    B.v.y-=g*h;
    const drag=(.44-(B.hold?.08:0))/M;B.v.addScaledVector(B.v,-drag*spd*h);
    B.axes();
    const A=!B.air;
    if(ct){
      for(let i=0;i<2;i++)if(B.on[i]){B.v.addScaledVector(NN[i],F[i]/M*h)}
      // pitch torque from wheel loads
      const lever=.62;pt=(F[0]-F[1])*lever;
      // contact frame
      const nx=B.gn;tf.copy(B.F).addScaledVector(nx,-B.F.dot(nx)).normalize();tr.crossVectors(tf,nx);
      const sf=SURF[B.surf]||SURF[0],mu=sf.mu*B.o.mu,vf=B.v.dot(tf),vr=B.v.dot(tr);
      // longitudinal
      let a=-sf.rr*N/M*Math.sign(vf)-(B.surf===4?.05*vf:0);B.ped=0;B.brk=0;
      if(inp.pedal&&!inp.brake&&!B.rev){const P=clamp(250*(1-vf/(B.o.vPed||12.8)),0,250);if(vf<(B.o.vPed||12.8)){a+=P/M*(ct/2);B.ped=1}}
      if(inp.brake){B.brk=1;a-=Math.min(Math.abs(vf)/h*.5,mu*.62*N/M)*Math.sign(vf)}
      // pump: legs loaded through a dip or a transition push the bike out of it faster than it came in
      const load=B.hold?clamp(B.gf-1.12,0,1.6):0;if(load>0&&vf>3&&vf<26){const d=load*2.7;a+=d;B.pumpE+=d*h}else if(B.pumpE){if(B.pumpE>.35)B.ev('pump',{e:B.pumpE});B.pumpE=0}
      B.pump+=(Math.min(1,load)-B.pump)*Math.min(1,h*14);
      B.v.addScaledVector(tf,a*h);
      // steering
      const bank=clamp(nx.dot(t1.copy(tr).setY(0).normalize())*Math.sign(B.lat||1),-.2,.8);
      const aMax=Math.min(7.6*mu+8.5*Math.max(0,bank),Math.max(.6,vf*vf/2.0));
      let st=inp.steer||0;
      // gentle line assist: riders look where the trail goes
      const as=B.o.assist*(1-Math.min(1,Math.abs(st)*.85));let aA=0;
      if(as>0&&vf>1.5){const La=clamp(vf*.75,4,14),p=T.pos(B.s+La,B.d*(B.lineKeep??.55));const dx=p.x-B.p.x,dz=p.z-B.p.z,L2=dx*dx+dz*dz;const hx=tf.x,hz=tf.z,cr=(hx*dz-hz*dx);aA=clamp(2*vf*vf*cr/L2,-7.5,7.5)*as}
      const want=clamp(st*aMax+aA,-aMax*1.05,aMax*1.05);
      const rate=(Math.sign(want-B.lat)!==Math.sign(B.lat)||!st)?6.2:5.2;B.lat+=(want-B.lat)*Math.min(1,h*rate);B.steer+=(clamp(B.lat/Math.max(9,vf*vf)*1.7,-.55,.55)-B.steer)*Math.min(1,h*12);
      // lateral grip
      let muS=mu*(inp.brake?.8:1);const cap=muS*N/M*h*(B.rev?.12:1);const need=-vr;const app=clamp(need,-cap,cap);B.v.addScaledVector(tr,app);B.slip+=((Math.abs(need-app)>.02||B.rev||(inp.brake&&spd>5)?Math.min(1,Math.abs(need-app)*2+(B.rev?.9:0)+(inp.brake?.55:0)):0)-B.slip)*Math.min(1,h*10);
      // angular: pitch dynamic, roll & yaw controlled
      let wp=B.w.dot(B.R);
      const gp=Math.asin(clamp(tf.y,-1,1)),bp=Math.asin(clamp(B.F.y,-1,1));const kp=ct===2?18:26,kd=ct===2?5.5:6.5;
      // manual: pull the front up and keep it at the balance point; too far and it loops out
      const th=bp-gp;if(!B.man&&inp.shift&&spd>4&&!B.rev&&B.on[1]){B.man=1;B.manT=0;B.manS=0}
      if(B.man){B.manA=th;if(B.on[0])B.manT0=(B.manT0||0)+h;else{B.manT0=0;B.manT+=h;B.manS+=spd*h}
        if((!inp.shift&&th<.07)||(B.manT0>.35&&!inp.shift)||B.manT0>1||spd<2.5)B.endMan(false);
        else if(th>1.12)return B.crash('loop');
        else{const tip=1.5*(th-.56)+.22*Math.sin(B.time*2.1)+.13*Math.sin(B.time*5.3);const tg=(inp.shift?.9*(th<.3?1.9:1):-1.15)+tip-(inp.brake?2.1:0);wp+=(tg-wp)*Math.min(1,h*9)}}
      if(!B.man)wp+=pt/I*h;
      const lead=ct===1?((B.on[1]&&!B.on[0])?.02:-.02):0;if(!B.man){wp+=(kp*wrap(gp-bp+lead)-kd*wp)*h;if(inp.brake&&spd>1)wp-=1.6*h}
      const rh=t1.copy(tr);rh.y=0;rh.normalize();const uS=t2.set(rh.x*B.lat/g,1,rh.z*B.lat/g).normalize();const er=Math.atan2(uS.dot(B.R),uS.dot(B.U));B.rollErr=er;
      let wr=B.w.dot(B.F);wr+=(er*9.5-wr)*Math.min(1,h*16);
      let wy=B.w.dot(B.U);
      if(B.rev){const w0=Math.PI/.5*B.revDir;wy+=(w0-wy)*Math.min(1,h*18);const hv=t3.copy(B.v).setY(0).normalize(),hf=t1.copy(B.F).setY(0).normalize();if(hv.dot(hf)>.985){B.rev=0;wy*=.15}}
      else{const slipA=Math.atan2(vr,Math.max(1,vf));const wt=-B.lat/Math.max(2,vf)-slipA*(vf>2?4.5:0);wy+=(wt-wy)*Math.min(1,h*13)}
      B.w.set(0,0,0).addScaledVector(B.R,wp).addScaledVector(B.F,wr).addScaledVector(B.U,wy);
      B.surf=T.surf(B.s,B.d);B.wob=Math.max(0,B.wob-h*1.5);
    }else B.airCtl(h,inp);
    // integrate
    B.p.addScaledVector(B.v,h);const wl=B.w.length();if(wl>1e-6){qa.setFromAxisAngle(t1.copy(B.w).multiplyScalar(1/wl),wl*h);B.q.premultiply(qa).normalize()}
    B.axes();B.lean=Math.asin(clamp(-B.R.y,-1,1));
    B.tr.step(h,inp.tr||NOK,B.air&&B.airT>.06,inp.shift);
    // drivetrain visuals
    const vf=B.v.dot(B.F);for(let i=0;i<2;i++)B.spin[i]+=((B.on[i]&&!(i===1&&B.brk&&B.slip>.5))?vf/WB.rad:(B.sw=(B.sw??0),B.lastW||0))*h;if(ct)B.lastW=vf/WB.rad;else B.lastW=(B.lastW||0)*(1-.15*h);
    B.cad+=((B.ped?clamp(vf/.368/1.9,3,11):0)-B.cad)*Math.min(1,h*6);
    if(B.ped)B.crank+=B.cad*h;else{const k=Math.round(B.crank/Math.PI)*Math.PI;B.crank+=(k-B.crank)*Math.min(1,h*7)}
    // body vs ground / pit / colliders
    T.hint=B.s;const gy=T.height(B.p.x,B.p.z);B.hAbove=B.p.y-gy;B.maxH=Math.max(B.maxH,B.air?B.p.y-B.takeY:0);
    if(B.hAbove<.26)return B.crash('slam');
    if(!B.air&&B.gn.y<.66&&B.v.length()>5){B.wr=(B.wr||0)+B.v.length()*h;B.wg=.22}else if(B.wr&&(B.wg-=h)<=0)B.endWall(B.air);
    if(!B.air&&B.U.dot(B.gn)<.28)return B.crash('tip');
    t1.copy(B.p).addScaledVector(B.U,.62);if(t1.y<T.height(t1.x,t1.z)+.12)return B.crash('head');
    const pi=T.PIT[clamp(Math.round(B.s/.1),0,T.n-1)]&&T.PIT[clamp(Math.round(B.s/.1)-16,0,T.n-1)];if(pi&&ct&&!B.air&&Math.abs(B.d)<9)return B.crash('pit');
    if(B.col&&spd>2.5){const c=B.col(B.p.x,B.p.y,B.p.z);if(c)return B.crash('hit',c)}
    if(B.s>30&&Math.abs(B.d)>(B.o.bound||60))return B.crash('lost');
  }
  // seconds until the next lip at the current speed (0 = none close)
  lipT(){const T=this.t;for(const j of T.jumps){const e=j.s0-this.s;if(e>-.2&&e<8)return Math.max(.001,e/Math.max(3,Math.hypot(this.v.x,this.v.z)))}return 0}
  enter(z,i){const B=this;B.fx=i+1;const L=z.type==='loop';B.zu=B.s-z.a;B.zv=L?B.d:Math.asin(clamp(B.d/z.R,-.97,.97));z.at(B.zu,B.zv,zo);B.zs=B.v.x*zo.tx+B.v.y*zo.ty+B.v.z*zo.tz;const lv=B.v.x*zo.rx+B.v.y*zo.ry+B.v.z*zo.rz;B.zl=L?lv:lv/z.R;B.zm=0;B.zn=1;B.zt=0;B.zr=0;const hh=WB.hc+WB.rad;B.ex=B.p.x-zo.px-zo.nx*hh;B.ey=B.p.y-zo.py-zo.ny*hh;B.ez=B.p.z-zo.pz-zo.nz*hh;if(B.man)B.endMan(false);B.endWall(false);B.hold=false;B.charge=0;B.lean=0;B.rev=0;B.rot={P:0,Y:0,C:0,CP:0,CY:0,CPs:0};B.zq=(B.zq||new Q).copy(B.q);B.ev('enter',{z,v:B.zs})}
  // riding a loop or a full pipe: position on the surface is integrated directly, contact force decides if it holds
  zone(h,inp){const B=this,T=B.t,z=T.zones[B.fx-1],L=z.type==='loop',st=clamp(inp.steer||0,-1,1);B.time+=h;B.zt+=h;z.at(B.zu,B.zv,zo);
    let a=-g*zo.ty-(.44/M)*B.zs*Math.abs(B.zs)-.012*Math.max(0,B.zn)*g*Math.sign(B.zs);B.ped=B.brk=0;if(inp.pedal&&!inp.brake&&B.zs<(B.o.vPed||12.8)){a+=250/M*(L?.8:1);B.ped=1}if(inp.brake){a-=6*Math.sign(B.zs);B.brk=1}
    if(inp.jump&&L&&zo.k>.02&&zo.ny>.2){a+=2.4;B.pump+=(1-B.pump)*h*10}else B.pump*=1-6*h;B.zs+=a*h;B.zu+=B.zs*h;let N;
    if(L){const w=st*2.4-B.zv*(st?.4:1.8);B.zl+=(w-B.zl)*Math.min(1,h*5);B.zv+=B.zl*h;if(Math.abs(B.zv)>z.hw-.35){B.zv=Math.sign(B.zv)*(z.hw-.35);B.zl=0}N=g*zo.ny+zo.k*B.zs*B.zs}
    else{const R=z.R,K=T.at(T.K,clamp(z.a+B.zu,0,T.len)),end=z.L-B.zu<Math.max(27,B.zs*1.9)||B.zu<0,sn=Math.sin(B.zv),cs=Math.cos(B.zv);let al=(-g*sn*(end?1.7:1)-K*B.zs*B.zs*cs+(end?(cs<.2&&N0(B.zl)?Math.sign(B.zl)*9:0):st*(15.5+(st*B.zl>0?1:4))))/R-(st&&!end?.12:end?2.2:.62)*B.zl;B.zl+=al*h;B.zl=clamp(B.zl,-5.4,5.4);B.zv+=B.zl*h;N=g*cs+R*B.zl*B.zl-K*B.zs*B.zs*sn;
      const r0=B.zr||0;if(Math.abs(B.zv)>B.zm)B.zm=Math.abs(B.zv);const r1=Math.floor((Math.abs(B.zv)+.35)/(Math.PI*2));if(r1>r0){B.zr=r1;B.ev('orbit',{n:r1})}}
    B.zn+=(N/g-B.zn)*Math.min(1,h*18);z.at(B.zu,B.zv,zo);
    const hh=WB.hc+WB.rad,e=Math.exp(-h*9);B.ex*=e;B.ey*=e;B.ez*=e;B.p.set(zo.px+zo.nx*hh+B.ex,zo.py+zo.ny*hh+B.ey,zo.pz+zo.nz*hh+B.ez);
    const lv=L?B.zl:B.zl*(z.R-hh);B.v.set(zo.tx*B.zs+zo.rx*lv,zo.ty*B.zs+zo.ry*lv,zo.tz*B.zs+zo.rz*lv);
    n.set(zo.nx,zo.ny,zo.nz);tf.copy(B.v).normalize();tf.addScaledVector(n,-tf.dot(n)).normalize();const le=B.zl*(L?.08:.05)+st*.12;B.steer+=(st*.12-B.steer)*Math.min(1,h*8);tr.crossVectors(tf,n);n.addScaledVector(tr,le).normalize();tr.crossVectors(tf,n).normalize();basis(qb,tr,n,tf);B.w.set(0,0,0);qa.copy(B.q);B.zq.slerp(qb,Math.min(1,h*(B.zt<.25?16:60)));B.q.copy(B.zq);
    // angular velocity for whoever takes over at the end
    {const d=qa.invert().premultiply(B.q);const s=d.w<0?-1:1;B.w.set(d.x*s,d.y*s,d.z*s).multiplyScalar(2/h)}
    B.axes();B.gn.set(zo.nx,zo.ny,zo.nz);B.gf=Math.max(0,B.zn);for(let i=0;i<2;i++){const c=clamp(WB.c0*Math.max(0,B.zn)*(1-.13*B.zn),0,.34);B.cv[i]=0;B.c[i]+=(c-B.c[i])*Math.min(1,h*14);B.on[i]=true;B.spin[i]+=B.zs/WB.rad*h}
    B.lastW=B.zs/WB.rad;B.air=false;B.airT=0;B.tOff=0;B.slip=0;B.surf=L?3:2;B.lat=0;B.hAbove=hh;B.lean=0;B.s=z.sAt(B.zu);B.d=clamp(z.dAt(B.zv),-6,6);B.tr.step(h,NOK,false,false);
    B.cad+=((B.ped?clamp(B.zs/.368/1.9,3,11):0)-B.cad)*Math.min(1,h*6);if(B.ped)B.crank+=B.cad*h;else{const k=Math.round(B.crank/Math.PI)*Math.PI;B.crank+=(k-B.crank)*Math.min(1,h*7)}
    if(B.zt>.15&&!(!L&&z.L-B.zu<27)&&(N<-.6||B.zs<1.2&&(zo.ny<.55||B.zs<-1))){B.fx=0;B.air=true;B.airT=.1;B.tOff=.1;B.takeS=B.s;B.takeY=B.p.y;B.tr.reset();B.rot={P:0,Y:0,C:0,CP:0,CY:0,CPs:0};B.turned=0;B.pred=null;B.predT=0;B.popv=0;B.hs=0;B.hf=B.hb=false;B.w.multiplyScalar(.35);B.ev('fall',{z});return}
    if(B.zu>=z.L+(L?.6:1.1)){const m=B.zm,r=B.zr;B.fx=0;B.w.multiplyScalar(.2);B.s=z.a+(L?z.b-z.a:0)+(L?B.zu-z.L:B.zu);B.d=L?B.zv:z.R*Math.sin(B.zv);B.c=[WB.c0,WB.c0];B.cv=[0,0];B.turned=0;B.ev('exit',{z,max:m,n:r,v:B.zs,t:B.zt})}
  }
  predict(){const T=this.t,B=this,p=t1.copy(B.p),v=t2.copy(B.v);let s=B.s,t=0;const dt=.05;const off=WB.hc+WB.rad+.05;for(let i=0;i<110;i++){v.y-=g*dt;v.multiplyScalar(1-.0031*v.length()*dt);p.addScaledVector(v,dt);t+=dt;const q=T.loc(p.x,p.z,lo,s);s=q.s;const y=T.H(q.s,q.d,p.x,p.z);if(p.y-y<off*.92&&v.y<4){T.hint=s;T.normal(p.x,p.z,nn,.6);const o=this.pred||(this.pred={n:new V,v:new V,p:new V});o.n.set(nn.x,nn.y,nn.z);o.v.copy(v);o.p.copy(p);o.t=t;o.s=s;o.d=q.d;return o}}return this.pred}
  airCtl(h,inp){const B=this,T=B.t;B.predT-=h;if(B.predT<=0){B.predict();B.predT=.04}if(B.pred)B.pred.t-=h;
    let wx=B.w.dot(B.R),wy=B.w.dot(B.U),wz=-B.w.dot(B.F);
    // keys carried over from the ground only count after a pop; little hops never start a trick
    if(!inp.fwd)B.hf=false;if(!inp.back)B.hb=false;if((inp.steer||0)*B.hs<=.05)B.hs=0;
    const hop=!(B.popv>.5)&&B.pred&&B.airT+B.pred.t<.55?0:1;
    const P=hop*((inp.back&&!B.hb?1:0)-(inp.fwd&&!B.hf?1:0)),Y=B.hs?0:-hop*(inp.steer||0);const drive=Math.abs(P)+Math.abs(Y)>.2;
    const boost=1+(B.popv>1.6?.08:0),early=B.airT<.45?1.25:1;
    if(P){const tg=P*(P>0?6.35:6.0)*boost*(Math.abs(Y)>.3?.84:1);wx+=clamp(tg-wx,-13.5*early*h,13.5*early*h)}
    if(Y){const tg=Y*6.5*boost*(P?.84:1);wy+=clamp(tg-wy,-15*early*h,15*early*h)}
    const pr=B.pred;
    if(!drive&&pr){ // spot the landing: ease into the nearest rideable attitude
      const nL=t1.copy(pr.n),f=t2.copy(pr.v).setY(pr.v.y*.6);f.addScaledVector(nL,-f.dot(nL));if(f.lengthSq()<.01)f.copy(B.F);f.normalize();
      const fast=clamp(1-(pr.t-.25)/.9,0,1);if(fast<1){const vf=t3.copy(B.v).normalize();const m=.8;vf.y=lerp(vf.y,f.y,.3);vf.normalize();nL.lerp(YUP,m*(1-fast)).normalize();f.lerp(vf,(1-fast)*.85).normalize();f.addScaledVector(nL,-f.dot(nL)).normalize()}
      if(f.dot(B.F)<0&&(Math.abs(B.rot.Y)+B.rot.CY>1.4||Math.abs(B.w.dot(B.U))>1.5))f.negate();
      const r=t3.crossVectors(f,nL);basis(qa,r,nL,f);const e=qa.multiply(qb.copy(B.q).invert());if(e.w<0)e.set(-e.x,-e.y,-e.z,-e.w);const an=2*Math.acos(clamp(e.w,-1,1)),sn=Math.sqrt(Math.max(1e-9,1-e.w*e.w));
      const win=1.25*B.o.airAssist;
      if(an<win){const k=Math.min(2.9,an*4.2)*(1-.35*an/win);const tx=e.x/sn*k,ty=e.y/sn*k,tz=e.z/sn*k;const m=Math.min(1,h*7.5);B.w.x+=(tx-B.w.x)*m;B.w.y+=(ty-B.w.y)*m;B.w.z+=(tz-B.w.z)*m;B.acct(h);B.guide(h,inp);return}
      const l=B.w.length();if(l>2.7)B.w.multiplyScalar(Math.max(2.7/l,1-1.5*h));B.acct(h);B.guide(h,inp);return}
    wz*=1-1.8*h;if(!P)wx*=1-1.1*h;if(!Y)wy*=1-1.1*h;
    const as=B.o.airAssist;if(P&&!Y)wz+=(-2.6*B.R.y*B.U.y*as-wz)*Math.min(1,h*4); // a plain flip stays square
    B.w.set(0,0,0).addScaledVector(B.R,wx).addScaledVector(B.U,wy).addScaledVector(B.F,-wz);
    if(Y&&!P&&B.U.y>.3&&as>0){const c=t1.crossVectors(B.U,YUP),k=3.4*as,m=Math.min(1,h*5.5),wu=B.w.dot(B.U);c.multiplyScalar(k);t2.copy(B.w).addScaledVector(B.U,-wu);t2.lerp(c,m);B.w.copy(t2).addScaledVector(B.U,wu)} // a plain spin stays flat
    B.acct(h);B.guide(h,inp)}
  acct(h){const B=this,r=B.rot,x=B.w.dot(B.R),y=B.w.dot(B.U),ax=Math.abs(x),ay=Math.abs(y);if(ax>1.5&&ay>1.5&&Math.min(ax,ay)>.38*Math.max(ax,ay)){r.C+=Math.hypot(x,y)*h;r.CP+=ax*h;r.CY+=ay*h;r.CPs+=x*h}else{r.P+=x*h;r.Y+=y*h}B.turned=Math.abs(r.P)+Math.abs(r.Y)+r.C}
  guide(h,inp){const B=this,T=B.t,pr=B.pred;if(!pr||B.o.airAssist<=0)return;const p=T.at(T.psi,clamp(pr.s,0,T.len)),rx=Math.cos(p),rz=Math.sin(p);const want=clamp(-pr.d/Math.max(.35,pr.t)*.9,-1,1)*1.9*B.o.airAssist;B.v.x+=rx*want*h;B.v.z+=rz*want*h}
  land(ct){const B=this,T=B.t;const air=B.airT;B.air=false;
    const nL=lN.copy(B.gn.copy(n));const vn=-B.v.dot(nL);
    const vt=t2.copy(B.v).addScaledVector(nL,B.v.dot(nL)*-1);const vl=vt.length();vt.normalize();
    const f=t3.copy(B.F).addScaledVector(nL,-B.F.dot(nL));const fl=f.length();f.normalize();
    let yaw=vl>1.5?Math.acos(clamp(f.dot(vt),-1,1)):0;const fakie=yaw>2.0;const ye=fakie?Math.PI-yaw:yaw;
    const pe=Math.asin(clamp(B.F.dot(nL),-1,1))*(B.U.dot(nL)<0?-1:1);const re=Math.atan2(B.R.dot(nL),B.U.dot(nL));
    const carve=(B.turned||0)<.9?Math.atan(Math.abs(B.lat||0)/9.81)*.9*clamp((1.1-air)/.6,0,1):0; // a skip in mid-corner keeps its lean
    const inv=B.U.dot(nL)<.12;const tl=B.tr.landing();
    const e={p:Math.abs(pe)/(pe<0?.74:.95),r:Math.max(0,Math.abs(re)-carve)/.74,y:ye/.80,v:Math.max(0,vn-6)/9.2,t:tl.bad};
    const worst=Math.max(e.p,e.r,e.y,e.v,e.t);const info={air,vn,pe,re,ye,fakie,worst,e,v:vl,tl,rot:{...B.rot},s:B.s,turned:B.turned||0};
    if(air<.32&&(B.turned||0)<.9){if(inv||worst>1.35)return B.crash('tip',info);B.tr.settle();B.ev('touch',info);return}
    const lim=(B.turned||0)<.9?1+.4*clamp((1-air)/.6,0,1):1;if(inv||worst>lim){info.why=inv?'inverted':Object.keys(e).reduce((a,b)=>e[a]>e[b]?a:b);return B.crash('land',info)}
    const wq=Math.max(e.p,e.r,e.y,e.t,e.v*.62);info.q=wq<.3?'perfect':wq<.62?'clean':'sketchy';
    B.tr.settle();B.lastLand=info;
    if(fakie){B.rev=1;B.revDir=Math.sign(B.w.dot(B.U)||B.rot.Y||1)}
    B.w.multiplyScalar(.45);const loss=clamp(.02+.10*Math.max(0,worst-.4)+(fakie?.10:0),0,.2);B.v.addScaledVector(vt.copy(B.v),-loss);B.wob=worst>.62?1:0;
    B.ev('land',info);B.turned=0}
  endWall(air){const B=this;if(B.wr>7)B.ev('wall',{d:B.wr,air});B.wr=0;B.wg=0}
  endMan(air){const B=this;if(B.man&&B.manT>.5)B.ev('manual',{d:B.manS,t:B.manT,air});B.man=0;B.manA=0;B.manT=0;B.manS=0;B.manT0=0}
  crash(why,info){const B=this;if(B.crashed)return;B.crashed=true;B.ev('crash',{why,info,v:B.v.clone(),w:B.w.clone()})}
}
const lN=new V,zo={};const ROFF=[-.24,-.12,0,.12,.24],NOK={},YUP=new V(0,1,0),qb=new Q;
const N0=w=>Math.abs(w)>1.2;
function wrap(a){while(a>Math.PI)a-=Math.PI*2;while(a<-Math.PI)a+=Math.PI*2;return a}
const mm={};
export function basis(q,r,u,f){ // right, up, forward -> quaternion (forward = -z)
  const m00=r.x,m10=r.y,m20=r.z,m01=u.x,m11=u.y,m21=u.z,m02=-f.x,m12=-f.y,m22=-f.z,t=m00+m11+m22;
  if(t>0){const s=.5/Math.sqrt(t+1);q.set((m21-m12)*s,(m02-m20)*s,(m10-m01)*s,.25/s)}
  else if(m00>m11&&m00>m22){const s=2*Math.sqrt(1+m00-m11-m22);q.set(.25*s,(m01+m10)/s,(m02+m20)/s,(m21-m12)/s)}
  else if(m11>m22){const s=2*Math.sqrt(1+m11-m00-m22);q.set((m01+m10)/s,.25*s,(m12+m21)/s,(m02-m20)/s)}
  else{const s=2*Math.sqrt(1+m22-m00-m11);q.set((m02+m20)/s,(m12+m21)/s,.25*s,(m10-m01)/s)}
  return q.normalize()}
