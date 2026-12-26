const $=s=>document.querySelector(s);const fmt=n=>Math.round(n).toLocaleString('en-US');const show=(e,on)=>e.classList.toggle('off',!on);
const QN={perfect:'Perfect',clean:'Clean',sketchy:'Sketchy'};
export class Hud{
  constructor(){this.s=$('#score b');this.f=$('#score i');this.t=$('#trick');this.b=$('#bar i');this.sh=0;this.tg=0;this.tt=0;this.live='';this.q=(c)=>this.t.querySelector(c)}
  vis(on){show($('#hud'),on)}
  reset(){this.sh=this.tg=0;this.s.textContent='0';this.flow(1);this.tt=0;this.t.className='';this.live='';for(const c of['.q','.n','.l','.p'])this.q(c).textContent=''}
  flow(f){this.f.textContent='×'+f.toFixed(1);this.f.classList.toggle('on',f>1.05)}
  air(name){if(this.live===name)return;this.live=name;if(!name)return;this.t.className='on live';this.q('.q').textContent='';this.q('.n').textContent=name;this.q('.l').textContent='';this.q('.p').textContent='';this.tt=9}
  land(o){this.live='';this.t.className='on pop '+o.q;this.q('.q').textContent=QN[o.q]+(o.first?' · New':'');this.q('.n').textContent=o.name;const l=this.q('.l');l.textContent='';if(o.lines.length>1||o.mult>1.02||o.mult<.98){for(const x of o.lines){const s=document.createElement('span');s.append(x.n+' ');const e=document.createElement('em');e.textContent=fmt(x.p);s.append(e);l.append(s)}const m=document.createElement('span');m.textContent='×'+o.mult.toFixed(1);l.append(m)}this.pt=o.pts;this.pv=0;this.tt=2.7}
  feat(o){this.live='';this.t.className='on pop';this.q('.q').textContent='';this.q('.n').textContent=o.name;this.q('.l').textContent='';this.pt=o.pts;this.pv=0;this.tt=2}
  note(o){this.live='';if(!o.pts){this.clear();return}this.t.className='on '+o.q;this.q('.q').textContent=QN[o.q]||'';this.q('.n').textContent=o.name&&!o.q?o.name:'';this.q('.l').textContent='';this.pt=o.pts;this.pv=0;this.tt=1.1}
  crash(){this.live='';this.t.className='on crash pop';this.q('.q').textContent='';this.q('.n').textContent='Crash';this.q('.l').textContent='';this.q('.p').textContent='';this.pt=0;this.tt=1.5}
  clear(){this.live='';this.t.classList.remove('on');this.tt=0;this.pt=0}
  update(dt,total,prog){this.tg=total;if(this.sh!==this.tg){const d=this.tg-this.sh;this.sh+=Math.sign(d)*Math.min(Math.abs(d),Math.max(30,Math.abs(d)*6)*dt*1.2+1);this.s.textContent=fmt(this.sh)}
    if(this.pt&&this.pv<this.pt){this.pv=Math.min(this.pt,this.pv+this.pt*dt*2.6);this.q('.p').textContent='+'+fmt(this.pv)}if(this.tt>0){this.tt-=dt;if(this.tt<=0)this.t.classList.remove('on')}this.b.style.transform=`scaleX(${prog})`}
}
// controls and tricks, as shown in Settings. '+' = together, '/' = either
const KEYS=[
  ['Ground',[['Pedal','W'],['Brake','S'],['Steer','A / D'],['Load up, release at the lip to pop','Space'],['Pump: hold through dips and landings','Space'],['Carve up the pipe walls','A / D'],['Manual','Shift'],['Look around','Mouse']]],
  ['Air',[['Front flip','W'],['Backflip','S'],['Spin','A / D'],['Cork','S + A / D'],['Rodeo','W + A / D']]],
  ['Game',[['First / third person','V / C'],['Restart','R'],['Pause','Esc']]],
  ['Bike tricks',[['Tailwhip','J'],['Barspin','K'],['No-Hander','L'],['Superman','U'],['Can-Can','I'],['Nac-Nac','O'],['X-Up','P'],['No-Footer','N'],['Tabletop','M'],['Heel Clicker','H'],['Toboggan','Y'],['Tuck No-Hander',','],['Indian Air','.'],['Other side','Shift']]],
  ['Two at once',[['Rock Solid','L + U'],['Seat Grab','U + Y'],['Nothing','L + N'],['Cliffhanger','L + H'],['Lazy Boy','N + Y'],['No-Hander Can-Can','I + L'],['No-Hander Nac-Nac','O + L'],['Turndown','M + P'],['Scissor Kick','I + O'],['Whip-Bar','J + K']]],
  ['Flips and spins mixed',[['Flair','Backflip + 180'],['Front Flair','Front flip + 180'],['Cashroll','Backflip + 360'],['Flipwhip','Backflip + J'],['Truckdriver','360 + K'],['Half Whip','180 + J']]]];
export class Ui{
  constructor(h){this.h=h;this.sel=0;this.cur=null;addEventListener('keydown',e=>{if(!this.cur)return;const b=[...this.cur.querySelectorAll('button')];if(!b.length)return;if(['ArrowDown','KeyS','ArrowUp','KeyW'].includes(e.code)&&!e.repeat){const d=e.code==='ArrowDown'||e.code==='KeyS'?1:-1;this.pick((this.sel+d+b.length)%b.length)}else if((e.code==='Enter'||e.code==='Space')&&!e.repeat){e.preventDefault();b[this.sel]&&b[this.sel].click()}})}
  pick(i){this.sel=i;[...this.cur.querySelectorAll('button')].forEach((b,k)=>b.classList.toggle('sel',k===i))}
  none(){for(const i of['#menu','#card','#pause','#settings'])show($(i),false);this.cur=null;this.back=null}
  btns(el,list){el.textContent='';for(const[t,f]of list){const b=document.createElement('button');b.textContent=typeof t==='function'?t():t;b.tabIndex=-1;b.onclick=()=>{f(b);if(typeof t==='function')b.textContent=t()};b.onmouseenter=()=>this.pick([...el.querySelectorAll('button')].indexOf(b));el.append(b)}}
  settings(list,back){this.none();const s=$('#settings');this.btns(s.querySelector('.btn'),[...list,['Back',back]]);const K=s.querySelector('.keys');if(!K.firstChild)for(const[h,rows]of KEYS){const e=document.createElement('section'),t=document.createElement('h3');t.textContent=h;e.append(t);for(const[n,k]of rows){const r=document.createElement('div'),a=document.createElement('span'),b=document.createElement('span');r.className='r';a.textContent=n;for(const p of k.split(' ')){{const c=document.createElement(/^(\+|\/|Backflip|Front|flip|180|360|Mouse)$/.test(p)?'i':'kbd');c.textContent=p;b.append(c)}}r.append(a,b);e.append(r)}K.append(e)}s.scrollTop=0;show(s,true);this.cur=s;this.back=back;this.pick(0)}
  menu(levels,sel,go,set){this.none();const m=$('#menu'),l=$('#levels');l.textContent='';levels.forEach((x,i)=>{const b=document.createElement('button');b.className='lvb';b.tabIndex=-1;b.append(x.name);if(x.best){const s=document.createElement('small');s.textContent=fmt(x.best);b.append(s)}b.onclick=()=>go(i);b.onmouseenter=()=>this.pick(i);l.append(b)});{const b=document.createElement('button');b.className='lvb set';b.tabIndex=-1;b.textContent='Settings';b.onclick=set;b.onmouseenter=()=>this.pick(levels.length);l.append(b)}show(m,true);this.cur=m;this.pick(sel)}
  pause(list){this.none();const p=$('#pause');this.btns(p.querySelector('.btn'),list);show(p,true);this.cur=p;this.pick(0)}
  card(o,list){this.none();const c=$('#card');c.querySelector('.lv').textContent=o.level;c.querySelector('.tag').textContent=o.tag||'';const r=c.querySelector('.rows');r.textContent='';for(const[a,b]of o.rows){const x=document.createElement('span'),y=document.createElement('span');x.textContent=a;y.textContent=b;r.append(x,y)}this.btns(c.querySelector('.btn'),list);show(c,true);this.cur=c;this.pick(0);const B=c.querySelector('.big');const t0=performance.now();const f=()=>{const k=Math.min(1,(performance.now()-t0)/1100),e=1-Math.pow(1-k,3);B.textContent=fmt(o.score*e);if(k<1&&this.cur===c)requestAnimationFrame(f);else B.textContent=fmt(o.score)};f()}
  load(p){const l=$('#load');if(p===null){show(l,false);return}show(l,true);l.querySelector('.ln i').style.transform=`scaleX(${p})`}
}
export{fmt};
