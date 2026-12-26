// Autopilot for the menu backdrop and for testing.
export const aim=(T,b)=>{if(b.air)return 0;const v=b.speed(),La=Math.max(4,Math.min(15,v*.8)),p=T.pos(b.s+La,0),dx=p.x-b.p.x,dz=p.z-b.p.z,l=Math.hypot(b.F.x,b.F.z);const cr=(b.F.x*dz-b.F.z*dx)/l;const a=2*v*v*cr/(dx*dx+dz*dz)/7.6;return Math.max(-1,Math.min(1,a*1.1))};
const inJ=(T,s)=>T.jumps.some(j=>s>j.s0+j.xk-2&&s<j.s0+j.xe+3);
export class Bot{
  constructor(T,plan){this.T=T;this.plan=plan||(()=>null);this.inp={tr:{}};this.cur=null;this.ji=-1}
  read(b){const T=this.T,i=this.inp;const k=T.jumps.findIndex(j=>(!b.air&&b.s<j.s0+.05)||(b.air&&b.s<j.s0+j.xe&&b.s>j.s0-1)),j=T.jumps[k];if(k!==this.ji){this.ji=k;this.cur=j?this.plan(j,k):null}if(b.air&&j&&b.takeS>j.s0+3)this.cur=null;
    i.pedal=true;i.steer=aim(T,b);i.fwd=i.back=i.jump=i.brake=i.shift=false;for(const x in i.tr)i.tr[x]=0;const c=this.cur;
    if(b.fx)i.steer=T.zones[b.fx-1].type==='pipe'?(this.carve??1):0;
    if(this.man&&!b.air&&b.s>(this.manFrom||0)&&!inJ(T,b.s))i.shift=(b.man?b.manA:0)<.52;if(!b.air&&j&&!(c&&c.nopop)){const dist=j.s0-b.s,v=b.speed();if(dist<v*.6&&dist>.03*v+.1)i.jump=true}
    if(b.air&&c&&b.airT>.04){const PI2=Math.PI*2,tl=b.pred?b.pred.t:9;let fd=true;if(c.flip){const need=PI2*Math.abs(c.flip)-.85,r=Math.abs(b.rot.P)+b.rot.CP;if(r<need){fd=false;if(c.flip>0)i.back=true;else i.fwd=true}}if(c.spin&&(fd||!c.seq)){const need=Math.PI*Math.abs(c.spin)/180-.75,r=Math.abs(b.rot.Y)+b.rot.CY;if(r<need)i.steer=Math.sign(c.spin)}
      i.shift=!!c.shift;for(const t0 of c.tr||[]){const t=typeof t0==='string'?{k:t0}:t0,id=t.k,s=b.tr.s[id],n=t.n||1;if(id==='whip'||id==='bar'){const T1=id==='whip'?.68:.46;if(s.revs<n&&!(s.on&&s.revs===n-1&&s.ang%PI2>1.5)&&(s.on||tl>T1+.1))i.tr[id]=1}else if(tl>.42&&b.airT>(t.at||0)&&(!t.to||b.airT<t.to))i.tr[id]=1}}
    return i}
}
