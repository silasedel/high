// A level is one long trail. World <-> trail coordinates (s = horizontal distance along
// the trail, d = signed lateral offset, right positive). Height is H(s,d).
import {clamp,lerp,sstep,noise2,fbm} from './noise.js';
import {zoneShape} from './zones.js';
export const DS=.1, G=9.81;
const RAD=Math.PI/180;
export class Pen{
  constructor(y0=0){this.y=[y0];this.th=[-4*RAD];this.k=[0];this.w=[2];this.sf=[0];this.a=0;this.cur={w:2,sf:0,bump:0,ch:0};this.ch=[0];this.bump=[0];this.vis=[NaN];this.jumps=[];this.marks=[];this.cuts=[];this.wood=[];this.th0=-4*RAD;this.pit=[0];this.zones=[];this.rails=[]}
  get s(){return(this.y.length-1)*DS}
  get Y(){return this.y[this.y.length-1]}
  set(o){Object.assign(this.cur,o);return this}
  push(th,k=0,o){const y=this.Y+Math.tan(th)*DS;this.y.push(y);this.th.push(th);this.k.push(k);const c=this.cur;this.w.push(c.w);this.sf.push(c.sf);this.ch.push(c.ch);this.bump.push(c.bump);this.vis.push(o&&o.vis!==undefined?o.vis:NaN);this.pit.push(o&&o.pit?1:0);this.th0=th}
  pushY(y,o){const th=Math.atan((y-this.Y)/DS);this.push(th,0,o)}
  arc(deg,R=12){const a=Math.sin(this.th0),b=Math.sin(deg*RAD),L=Math.max(DS,Math.abs(b-a)*R),n=Math.max(1,Math.round(L/DS));for(let i=1;i<=n;i++)this.push(Math.asin(lerp(a,b,i/n)));return this}
  // straight section, optional heading change `turn` in degrees (right +), eased
  run(len,deg,turn=0,R=30){if(deg!==undefined)this.arc(deg,R);const n=Math.round(len/DS),t=turn*RAD;for(let i=0;i<n;i++){const u=(i+.5)/n,e=turn?trap(u):0;this.push(this.th0,t*e/(n*DS))}return this}
  roll(h,L,n=1){const y0=this.Y,s=Math.tan(this.base||-4*RAD);for(let j=0;j<n;j++){const m=Math.round(L/DS),b=this.Y,g=Math.tan(this.grade*RAD);for(let i=1;i<=m;i++){const u=i/m;this.pushY(b+g*i*DS+h*.5*(1-Math.cos(u*Math.PI*2)))}}this.th0=Math.atan(Math.tan(this.grade*RAD));return this}
  mark(name,o={}){this.marks.push({s:this.s,name,...o});return this}
  // vertical loop: the trail side-steps underneath while the bike goes over the top
  loop(o={}){const w=this.cur.w,a=this.s,L=o.len??17,t=o.turn??26;this.set({w:2});this.run(L/2,undefined,t).run(L/2,undefined,-t);this.zones.push({type:'loop',a,b:this.s,hw:o.hw??1.7});this.set({w});return this}
  pipe(len,turn=0,R=3.2){const a=this.s;this.run(len,undefined,turn);this.zones.push({type:'pipe',a,b:this.s,R});return this}
  // sagging rope bridge over a canyon
  bridge(len,end,o={}){const w=this.cur.w,a=this.s;this.set({w:o.w??1.3,bump:0});this.arc(end,len/Math.abs(Math.sin(end*RAD)-Math.sin(this.th0)));const b=this.s;this.wood.push({a,b,w:o.w??1.3,bridge:1});this.cuts.push({a:a+.8,b:b-.8,depth:o.depth??26,bridge:1});this.set({w});return this}
  // ballistic jump. v: speed at the lip, lip/land in degrees (absolute), k>1 = harder landing
  jump(j){
    const J={lip:18,land:-20,R:6.5,k:1,shape:'table',depth:2,w:2.2,after:-6,minLand:7,pop:1.0,...j};const pw=this.cur.w;this.set({w:J.w});this.run(J.pre??Math.max(5,J.v*.6));
    const sIn=this.s;this.arc(J.lip,J.R);const ns=Math.round((J.straight??.6)/DS);for(let i=0;i<ns;i++)this.push(J.lip*RAD);
    const s0=this.s,y0=this.Y,v=J.v,a=J.lip*RAD,tl=Math.tan(J.land*RAD);
    const traj=(vv,pop)=>{const vx=vv*Math.cos(a)-pop*Math.sin(a),vy=vv*Math.sin(a)+pop*Math.cos(a);return{vx,vy,y:x=>vy/vx*x-G*x*x/(2*vx*vx)*(1+.0035*x),sl:x=>vy/vx-G*x/(vx*vx)}};
    const T=traj(v,J.pop),slow=traj(v*(J.slow??.88),0),fast=traj(v*1.08+1.3,3.6);
    let xs,ys,xk,line,del=J.hard??6;
    for(;del<30;del+=.5){xs=.2;const g0=Math.tan((J.land-del)*RAD);while(T.sl(xs)>g0&&xs<110)xs+=.05;ys=T.y(xs);line=x=>ys+(x-xs)*tl;
      xk=0;for(let x=xs-.8;x>1;x-=.1)if(slow.y(x)-line(x)>(J.clear??(J.shape==='table'?.18:.45))){xk=x}else if(xk)break;
      if(xk){const min=J.table??.5;xk=Math.max(xk,xs*min,1.5);if(slow.y(xk)-line(xk)>.1)break}}
    const hit=t=>{let x=xk+.2;while(t.y(x)>line(x)&&x<140)x+=.05;return x};
    const xHi=hit(fast),xe=Math.max(xHi+5,xs+J.minLand),yk=y0+line(xk);J.del=del;
    const nk=Math.round(xk/DS),ne=Math.round((xe-xk)/DS),lipY=y0;
    for(let i=1;i<=nk;i++){const x=i*DS,u=x/xk;let y;
      if(J.shape==='table'){const top=lerp(lipY-.22,yk,u);y=x<.45?lerp(lipY,top,sstep(0,.45,x)):top;if(u>.9)y=lerp(top,yk,sstep(.9,1,u))}
      else{const fl=Math.min(lipY,yk)-J.depth,wall=J.shape==='canyon'?.5:.35,rise=Math.min(xk*.45,J.shape==='canyon'?1.2:J.depth*.75);
        const n=J.rail?0:noise2(x*.7,s0)*.25*J.depth*.3;y=x<wall?lerp(lipY,fl+n,sstep(0,wall,x)):x>xk-rise?lerp(fl+n,yk,sstep(0,1,(x-xk+rise)/rise)):fl+n}
      this.pushY(y,{pit:J.shape!=='table'})}
    for(let i=1;i<=ne;i++)this.pushY(y0+line(xk+i*DS));this.th0=J.land*RAD;
    const T2=T;this.jumps.push({...J,s0,y0,sIn,xs,ys,xk,yk,xe,air:xs/T2.vx,id:this.jumps.length,xHi,hgt:Math.max(...[...Array(40)].map((_,i)=>T2.y(i/39*xs)-lerp(0,ys,i/39)))});
    if(J.rail)this.rails.push({s:s0+xk*.5,y:Math.min(lipY,yk)-J.depth,hw:J.railW??2.7,j:this.jumps.length-1});
    if(J.canyon)this.cuts.push({a:s0+.25,b:s0+xk-.6,depth:J.canyon});
    if(J.woodRamp)this.wood.push({a:s0-J.woodRamp,b:s0,w:J.w});
    this.set({w:pw});this.arc(J.after,J.Rout||16);return this}
  drop(h,land=-32,o={}){return this.jump({lip:o.lip??-2,land,shape:'gap',depth:.3,drop:0,R:20,...o})}
}
function trap(u){const e=.25;const t=u<e?sstep(0,e,u):u>1-e?sstep(0,e,1-u):1;return t/(1-e)}
export class Track{
  constructor(pen,def){
    this.def=def;this.pen=pen;this.n=pen.y.length;this.len=(this.n-1)*DS;const n=this.n;
    this.Y=Float32Array.from(pen.y);this.K=smooth(Float32Array.from(pen.k),12);this.W=smooth(Float32Array.from(pen.w),10);this.CH=smooth(Float32Array.from(pen.ch),8);this.BP=smooth(Float32Array.from(pen.bump),10);this.SF=Uint8Array.from(pen.sf);this.PIT=Uint8Array.from(pen.pit);
    this.psi=new Float32Array(n);this.cx=new Float64Array(n);this.cz=new Float64Array(n);
    let p=def.psi0||0,x=0,z=0;for(let i=0;i<n;i++){this.psi[i]=p;this.cx[i]=x;this.cz[i]=z;x+=Math.sin(p)*DS;z-=Math.cos(p)*DS;p+=this.K[i]*DS}
    // base line for the natural ground: trail with pits bridged, heavily smoothed
    const b=new Float32Array(this.Y);for(const j of pen.jumps){const a=Math.round((j.sIn)/DS),e=Math.min(n-1,Math.round((j.s0+j.xk+2)/DS));for(let i=a;i<=e;i++)b[i]=lerp(this.Y[a],this.Y[e],(i-a)/(e-a))-(def.under??.3)}
    this.B=smooth(smooth(b,def.baseSm??50),def.baseSm??50);this.V=new Float32Array(n);
    this.jumps=pen.jumps;this.cuts=pen.cuts;this.wood=pen.wood;this.marks=pen.marks;this.hint=0;
    this.minZ=this.cz[n-1];this.rails=pen.rails;this.flex={s:-1e3,a:0,br:pen.wood.find(q=>q.bridge)};this.zones=pen.zones.map(z=>zoneShape(z,this));this.tubes=this.zones.filter(z=>z.type==='pipe');for(const r of this.rails){const p=this.at(this.psi,r.s),q=this.pos(r.s,0);r.x=q.x;r.z=q.z;r.sn=Math.sin(p);r.cs=Math.cos(p)}
  }
  i(s){return clamp(s/DS,0,this.n-1.001)}
  at(A,s){const f=this.i(s),i=f|0;return A[i]+(A[i+1]-A[i])*(f-i)}
  pos(s,d,o={}){const S=clamp(s,0,this.len),e=s-S,p=this.at(this.psi,S),sn=Math.sin(p),cs=Math.cos(p),f=fd(d);o.x=this.at(this.cx,S)+sn*e+cs*f+(d-f);o.z=this.at(this.cz,S)-cs*e+sn*f;return o}
  // where and how fast to put a rider back on the trail after a crash at s
  spawn(s){const J=this.jumps;let ns=s+4;for(let k=0;k<4;k++){const a=ns;const q=J.find(j=>ns>j.s0-3&&ns<j.s0+j.xs+4);if(q)ns=q.s0+q.xs+4.5;const z=this.zones.find(z=>ns>z.a-(z.type==='loop'?16:3)&&ns<z.b+2);if(z)ns=z.b+(z.type==='loop'?3:3);if(ns===a)break}if(ns>this.len-16)ns=this.len-16;const n=J.find(j=>j.s0>ns-1),z=this.zones.find(z=>z.type==='loop'&&z.a>ns);let v=n?clamp(n.v*.95,8,23):9;if(z&&(!n||z.a<n.s0))v=Math.max(v,17.5);return[ns,v]}
  // inverse mapping, Newton iterations from hint
  loc(x,z,o={},hint=this.hint){let s=hint,d=0;
    for(let k=0;k<7;k++){const S=clamp(s,0,this.len),e=s-S,p=this.at(this.psi,S),sn=Math.sin(p),cs=Math.cos(p),f=fd(d),kk=e?0:this.at(this.K,S);
      const rx=x-(this.at(this.cx,S)+sn*e+cs*f+(d-f)),rz=z-(this.at(this.cz,S)-cs*e+sn*f);
      const fp=Math.abs(d)<8?1:1-Math.tanh((Math.abs(d)-8)/6)**2;const g=Math.max(.25,1-kk*f);
      const a=sn*g,c=-cs*g,b=cs*fp+1-fp,q=sn*fp,det=a*q-b*c;const ds=(rx*q-b*rz)/det,dd=(a*rz-c*rx)/det;
      s+=clamp(ds,-60,60);d+=clamp(dd,-80,80);if(Math.abs(ds)+Math.abs(dd)<1e-4)break}
    o.s=s;o.d=d;return o}
  // trail cross-section + natural blend. vis=true gives ground under wooden ramps
  H(s,d,x,z,vis){
    const S=clamp(s,0,this.len),D=this.def;let Y=this.at(this.Y,S),w=this.at(this.W,S);const B=this.at(this.B,S)-Math.max(0,s-this.len)*.08,ad=Math.abs(d),ch=this.at(this.CH,S);
    if(x===undefined){const p=this.pos(s,d);x=p.x;z=p.z}
    let N=B+D.natural(s,d,x,z,this);
    for(const c of this.cuts){const m=c.depth>0?noise2(x*.05+c.a,z*.05)*3+noise2(x*.21,z*.21+c.a)*1.1:0,q=ad<w+1?0:sstep(w+1,w+9,ad)*m,wd=c.wide?sstep(5,40,ad)*c.wide:0;const t=sstep(c.a-wd+q-.25,c.a-wd+q+.6+ad*.05,s)*(1-sstep(c.b+wd+q-1.2-ad*.05,c.b+wd+q+.2,s));if(t>0)N-=c.depth*t*(1+.15*noise2(x*.08,z*.08))}
    for(const r of this.rails){const e=Math.abs((x-r.x)*r.sn-(z-r.z)*r.cs),df=Math.abs(N-r.y),o=r.hw+.8+df*.62;if(e<o)N=lerp(r.y,N,sstep(r.hw,o,e)*1)}
    let tb=null;for(const z of this.tubes)if(s>z.a-4&&s<z.b+4&&ad<26){const e=sstep(z.a-3,z.a+.5,s)*(1-sstep(z.b-.5,z.b+3,s)),m=Y+z.R*lerp(.55,1.55,sstep(3.5,8,ad))+noise2(x*.3,z*.3)*.35;if(m>N)N=lerp(N,m,e*(1-sstep(13,26,ad)));if(s>z.a&&s<z.b)tb=z}
    const k=this.at(this.K,S),v2=D.bermV||140;
    // berm on the outside of turns
    const out=-Math.sign(k)*d,bk=Math.min(1,Math.abs(k)*v2/G);let berm=0,edge=w;
    if(ch<.99&&bk>.12){const u=clamp((out+w)/(2*w+.6),0,1);berm=(1-ch)*bk*(D.bermH??1.7)*u*u;if(out>0)edge=w+.6}
    // micro relief on the trail
    let mic=0;if(ad<w+3){const bp=this.at(this.BP,S);mic=(D.micro??.02)*noise2(x*1.3,z*1.3)+.35*(D.micro??.02)*noise2(x*4.1,z*4.1);if(bp>0)mic+=bp*D.bumps(s,d,x,z)*(1-sstep(w+.5,w+2.5,ad))}
    if(vis){for(const q of this.wood)if(s>q.a-.02&&s<q.b+.02&&ad<q.w+.4){const g=lerp(this.at(this.Y,q.a-.3),this.at(this.Y,q.a-.3)-.05,1);Y=Math.min(Y-.12,lerp(this.at(this.Y,q.a),Math.min(g,N),sstep(q.a,q.a+.7,s)*(q.bridge?1-sstep(q.b-.7,q.b,s):1))-.06)}}
    else if(this.flex.a>.001){const f=this.flex,q=f.br;if(s>q.a&&s<q.b&&ad<q.w+1)Y+=flexAt(f,s)}
    const T=Y+berm+mic-(1-ch)*.05*(1-sstep(.0,.9,ad))*(D.rut??1)+(1-ch)*.045*sstep(w*.75,w,ad)*(1-sstep(w,w+.7,ad));
    let H;
    const df=Math.abs(T-N),bl=(D.blend??1.1)+df*(D.side??1.15);
    const over=out>0&&bk>.12?edge:w;H=lerp(T,N,sstep(over-.05,over+bl,ad));
    for(const q of this.wood)if(q.bridge&&s>q.a+.6&&s<q.b-.6&&(vis||ad>q.w+.12))H=Math.min(H,N);
    if(ch>.001){// concrete half-pipe channel
      const wf=D.chFlat,R=D.chR,hw=D.chWall+(D.wallVar?D.wallVar(s,d,k):0);const u=ad-wf;let c;
      if(u<=0)c=Y+mic;else{const m=R*.965,q=Math.min(u,m);c=Y+R-Math.sqrt(R*R-q*q)+mic;if(u>m)c+=(u-m)*3.6;c=Math.min(c,Y+hw)}
      const uTop=topU(R,hw),lip=wf+uTop+.42;const g=ad>lip?lerp(c,N,sstep(lip,lip+.12+.0*df,ad)):c;H=lerp(H,g,ch>.5?1:ch*2)}
    if(tb&&!vis&&ad<tb.R*.97)H=Math.max(H,Y+tb.R-Math.sqrt(tb.R*tb.R-d*d));
    if(tb&&vis&&ad<tb.R+.45)H=Math.min(H,Y-.3+(ad>2.6?(ad-2.6)*.9:0));
    return H}
  height(x,z){const q=this.loc(x,z,_q,this.hint);return this.H(q.s,q.d,x,z)}
  // normal by finite differences
  normal(x,z,o,e=.12){const a=this.height(x-e,z),b=this.height(x+e,z),c=this.height(x,z-e),d=this.height(x,z+e);let nx=(a-b)/(2*e),nz=(c-d)/(2*e);const l=1/Math.hypot(nx,1,nz);o.x=nx*l;o.y=l;o.z=nz*l;return o}
  surf(s,d){const S=clamp(s,0,this.len),ad=Math.abs(d);for(const q of this.wood)if(s>q.a&&s<q.b+.1&&ad<q.w+.1)return 3;const w=this.at(this.W,S),ch=this.at(this.CH,S);if(ch>.5&&ad<this.def.chFlat+4)return 2;if(ad<w+.5)return this.SF[Math.round(this.i(S))]===1?1:(this.def.trailSurf??0);return this.def.offSurf??4}
}
// the deck gives under the rider and ripples ahead; fades out at the anchors
export function flexAt(f,s){const q=f.br,e=s-f.s,w=Math.min(1,(s-q.a)/4)*Math.min(1,(q.b-s)/4);return -f.a*w*(.24*Math.exp(-e*e/14)+.05*Math.sin(e*.9-f.t*7)*Math.exp(-Math.abs(e)*.12))}
export function topU(R,h){return h<R*.74?Math.sqrt(R*R-(R-h)**2):R*.965+(h-(R-Math.sqrt(R*R-(R*.965)**2)))/3.6}
const _q={};
export function fd(d){const a=Math.abs(d);return a<8?d:Math.sign(d)*(8+6*Math.tanh((a-8)/6))}
export function smooth(a,r){const n=a.length,o=new Float32Array(n);let c=0;const p=new Float64Array(n+1);for(let i=0;i<n;i++)p[i+1]=p[i]+a[i];for(let i=0;i<n;i++){const l=Math.max(0,i-r),h=Math.min(n,i+r+1);o[i]=(p[h]-p[l])/(h-l)}return o}
