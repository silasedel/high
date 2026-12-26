// Trick definitions, in-air trick state, naming and scoring. DOM-free.
import {clamp} from './noise.js';
const PI2=Math.PI*2;
export const TR={
  whip:{n:'Tailwhip',type:'spin',t:.68,p:800,multi:['','Tailwhip','Double Whip','Triple Whip','Quad Whip','Quint Whip']},
  bar:{n:'Barspin',type:'spin',t:.46,p:500,multi:['','Barspin','Double Barspin','Triple Barspin','Quad Barspin','Quint Barspin']},
  noh:{n:'No-Hander',type:'pose',p:500,in:.24,out:.24,H:1},
  sup:{n:'Superman',type:'pose',p:850,in:.34,out:.36,F:1},
  can:{n:'Can-Can',type:'pose',p:400,in:.24,out:.24,F:1},
  nac:{n:'Nac-Nac',type:'pose',p:400,in:.26,out:.26,F:1},
  xup:{n:'X-Up',type:'pose',p:300,in:.24,out:.2},
  nof:{n:'No-Footer',type:'pose',p:550,in:.24,out:.26,F:1},
  tab:{n:'Tabletop',type:'pose',p:350,in:.3,out:.3},
  hee:{n:'Heel Clicker',type:'pose',p:700,in:.3,out:.28,F:1},
  tob:{n:'Toboggan',type:'pose',p:450,in:.26,out:.26,H:1},
  tuck:{n:'Tuck No-Hander',type:'pose',p:650,in:.26,out:.26,H:1},
  ind:{n:'Indian Air',type:'pose',p:750,in:.3,out:.3,F:1},
};
export const IDS=Object.keys(TR);
export class TrickState{
  constructor(){this.s={};for(const k of IDS)this.s[k]={w:0,ang:0,rate:0,dir:1,hold:0,full:0,used:0,on:false,revs:0};this.reset()}
  reset(){for(const k of IDS){const t=this.s[k];t.hold=0;t.full=0;t.used=0;t.revs=0;t.side=t.side||1;t.sim={};if(!t.on){t.ang=0;t.rate=0;t.w=0}}this.mix={}}
  hard(){for(const k of IDS){const t=this.s[k];t.on=false;t.ang=0;t.rate=0;t.w=0;t.hold=0;t.full=0;t.used=0;t.revs=0;t.sim={}}this.mix={}}
  step(dt,keys,air,shift){
    const act=[];
    for(const k of IDS){const d=TR[k],t=this.s[k],key=air&&!!keys[k];
      if(d.type==='spin'){
        const W=PI2/d.t;
        if(key&&!t.on){t.on=true;t.dir=shift?-1:1;t.rate=Math.max(t.rate,W*.35)}
        if(t.on){
          const rem=PI2-(t.ang%PI2);
          if(key)t.rate+=(W-t.rate)*Math.min(1,dt*11);
          else{ // released: finish the current revolution and catch it
            const tgt=Math.max(W*.55,Math.min(W*.95,rem*7+1.2));t.rate+=(tgt-t.rate)*Math.min(1,dt*14)}
          const a0=t.ang;t.ang+=t.rate*dt;
          if(Math.floor(t.ang/PI2)>Math.floor(a0/PI2)){t.revs++;t.used=1;t.caught=true;if(!key){t.on=false;t.ang=0;t.rate=0}}
          if(t.on)act.push(k)}
        t.w=t.on?Math.min(1,t.w+dt*9):Math.max(0,t.w-dt*7);
      }else{
        if(key&&!t.on)t.side=shift?-1:1;
        t.on=key;const g=key?1/d.in:-1/d.out;t.lin=clamp((t.lin||0)+g*dt,0,1);const e=t.lin;t.w=e*e*(3-2*e);
        if(t.w>.55)act.push(k);
        if(t.w>.9){t.full+=dt;t.used=1}else if(t.w>.7)t.used=Math.max(t.used,.6);
        if(!air)t.lin=Math.max(0,t.lin-dt*5);
      }}
    if(act.length>1)for(const a of act)for(const b of act)if(a<b)this.mix[a+'+'+b]=(this.mix[a+'+'+b]||0)+dt;
    return act}
  // what would go wrong if we touched down now
  landing(){let bad=0,why='';for(const k of IDS){const d=TR[k],t=this.s[k];if(d.type==='spin'){if(t.on){const r=t.ang%PI2,e=Math.min(r,PI2-r);const x=e/.6;if(x>bad){bad=x;why=k}if(x<=1&&r>Math.PI){t.revs++;t.used=1}}}
      else{const x=(t.w-.12)/(d.F||d.H?.5:.75);if(x>bad){bad=x;why=k}}}return{bad,why}}
  settle(){for(const k of IDS){const t=this.s[k];if(TR[k].type==='spin'){t.on=false;t.ang=0;t.rate=0}}}
}
const FL=['','','Double ','Triple ','Quad '];
export function describe(ts,rot){ // rot:{P,Y,C,Croll,fakie} radians, signed
  const el=[],D=180/Math.PI;let fl=Math.round(Math.abs(rot.P)/PI2-.12),ck=Math.round(rot.C*D/180)*180,sp=Math.round(Math.abs(rot.Y)*D/180-.08)*180;
  if(ck<300)ck=0;
  if(!ck&&rot.C>1.2){ // small overlap: hand it back to the dominant axis
    fl=Math.round((Math.abs(rot.P)+rot.CP)/PI2-.12);sp=Math.round((Math.abs(rot.Y)+rot.CY)*D/180-.08)*180}
  if(ck>0&&sp>0){ck+=sp;sp=0}const back=(rot.P+(rot.CPs||0))>=0,S=ts.s,u=k=>S[k].used>0;
  if(fl>0)el.push({k:back?'bf':'ff',n:(fl<5?FL[fl]:fl+'x ')+(back?'Backflip':'Front Flip'),p:(back?1000:1400)*fl*(1+.45*(fl-1)),c:fl});
  if(ck>0){const q=ck/360;el.push({k:back?'ck':'fck',n:(back?'Cork ':'Rodeo ')+ck,p:(back?1700:2100)*q*(1+.4*Math.max(0,q-1)),c:q})}
  if(sp>0)el.push({k:'sp',n:sp+'',p:({180:300,360:900,540:1500,720:2500,900:3500,1080:4800,1260:6200,1440:8000})[sp]||10000,c:sp/360});
  const done=new Set(),mix=(a,b)=>u(a)&&u(b)&&((ts.mix[a<b?a+'+'+b:b+'+'+a]||0)>.12);
  const add=(k,n,p,...ks)=>{el.push({k,n,p,c:1,bike:1});ks.forEach(x=>done.add(x))};
  const hold=k=>1+Math.min(1.2,S[k].full*.8);
  if(mix('noh','sup'))add('rocksolid','Rock Solid',2300*hold('sup'),'noh','sup');
  else if(mix('sup','tob'))add('seatgrab','Superman Seat Grab',1900*hold('sup'),'sup','tob');
  if(!done.has('noh')&&mix('noh','nof'))add('nothing','Nothing',2000*hold('noh'),'noh','nof');
  if(!done.has('noh')&&mix('noh','hee'))add('cliff','Cliffhanger',2400*hold('hee'),'noh','hee');
  if(!done.has('nof')&&mix('nof','tob'))add('lazy','Lazy Boy',1700*hold('nof'),'nof','tob');
  if(!done.has('can')&&mix('can','noh')&&!done.has('noh'))add('cannoh','No-Hander Can-Can',1500*hold('can'),'can','noh');
  if(!done.has('nac')&&mix('nac','noh')&&!done.has('noh'))add('nacnoh','No-Hander Nac-Nac',1500*hold('nac'),'nac','noh');
  if(!done.has('tab')&&mix('tab','xup'))add('turndown','Turndown',1000*hold('tab'),'tab','xup');
  if(!done.has('can')&&mix('can','nac'))add('scissor','Scissor Kick',1300,'can','nac');
  if(mix('whip','bar')&&S.whip.revs&&S.bar.revs)add('truck','Whip-Bar',(1700)*(S.whip.revs+S.bar.revs)/2,'whip','bar');
  for(const k of IDS){if(done.has(k)||!u(k))continue;const d=TR[k],t=S[k];
    if(d.type==='spin'){if(t.revs)el.push({k,n:(t.dir<0?'Opposite ':'')+(d.multi[t.revs]||t.revs+'x '+d.n),p:d.p*t.revs*(1+.35*(t.revs-1))*(t.dir<0?1.15:1),c:t.revs,bike:1})}
    else el.push({k,n:d.n,p:d.p*t.used*hold(k),c:1,bike:1})}
  return{el,name:combo(el,rot)}}
function combo(el,rot){
  const g=k=>el.find(e=>e.k===k),bf=g('bf'),ff=g('ff'),sp=g('sp'),ck=g('ck')||g('fck'),w=g('whip'),b=g('bar');const n=[];const used=new Set();const use=(s,...e)=>{n.push(s);e.forEach(x=>used.add(x))};
  if(bf&&sp&&sp.n==='180')use(bf.c>1?'Double Flair':'Flair',bf,sp);
  else if(bf&&sp&&sp.n==='360')use('Cashroll',bf,sp);
  else if(ff&&sp&&sp.n==='180')use('Front Flair',ff,sp);
  if(bf&&!used.has(bf)&&w&&bf.c===1&&w.c===1&&!sp)use('Flipwhip',bf,w);
  if(sp&&!used.has(sp)&&b&&sp.n==='360'&&b.c===1)use('Truckdriver',sp,b);
  if(sp&&!used.has(sp)&&w&&sp.n==='180'&&w.c===1)use('Half Whip',sp,w);
  const o=[ck,bf,ff,sp].filter(e=>e&&!used.has(e)).map(e=>e.n);
  const r=el.filter(e=>e.bike&&!used.has(e)).map(e=>e.n);
  return[...o,...n,...r].join(' ')}
export class Score{
  constructor(){this.reset()}
  reset(){this.total=0;this.flow=0;this.rep={};this.best=0;this.log=[];this.seen=new Set();this.mn=0}
  land(desc,q,air){ // q: 'perfect' | 'clean' | 'sketchy'
    const el=desc.el;let sum=0;const lines=[];
    for(const e of el){const r=this.rep[e.n]||0,m=Math.max(.3,Math.pow(.72,r));this.rep[e.n]=r+1;const p=e.p*m;sum+=p;lines.push({n:e.n,p:Math.round(p/10)*10})}
    const n=el.length,mix=1+.6*(n-1)+.15*Math.max(0,n-2)*(n-2);const fresh=n>1&&!this.seen.has(desc.name)?1.15:1;if(n)this.seen.add(desc.name);
    const Q={perfect:1.5,clean:1.1,sketchy:.6}[q];
    if(n&&q!=='sketchy')this.flow=Math.min(10,this.flow+1);else if(q==='sketchy'&&(n||air>.9))this.flow=Math.floor(this.flow/2);
    const fl=1+.1*Math.max(0,this.flow-1);
    const airP=air>.9?Math.round(60*air*air/10)*10:0;
    const pts=Math.round((sum*mix*fresh*Q*fl+airP*Q)/10)*10;this.total+=pts;this.best=Math.max(this.best,pts);
    const o={name:desc.name,lines,mult:mix*fresh*Q*fl,mix,flow:fl,q,pts,air};this.log.push(o);return o}
  manual(m){const k=Math.max(.35,Math.pow(.88,this.mn=(this.mn||0)+1));const linked=m.air&&m.d>9;if(linked)this.flow=Math.min(10,this.flow+1);const fl=1+.1*Math.max(0,this.flow-1);const pts=Math.round(m.d*14*k*fl/10)*10;this.total+=pts;const o={name:'Manual '+Math.round(m.d)+' m',pts,flow:fl,linked};return o}
  wall(m){const k=Math.max(.35,Math.pow(.9,this.wn=(this.wn||0)+1)),fl=1+.1*Math.max(0,this.flow-1);const pts=Math.round(m.d*22*k*fl/10)*10;this.total+=pts;if(m.d>12)this.flow=Math.min(10,this.flow+1);return{name:'Wallride '+Math.round(m.d)+' m',pts,flow:1+.1*Math.max(0,this.flow-1)}}
  feature(name,pts,up=1){const k=this.fn||(this.fn={}),n=k[name]=(k[name]||0)+1;this.flow=Math.min(10,this.flow+up);const fl=1+.1*Math.max(0,this.flow-1);pts=Math.round(pts*Math.pow(.8,n-1)*fl/10)*10;this.total+=pts;return{name,pts,flow:fl}}
  crash(){this.flow=0}
}
