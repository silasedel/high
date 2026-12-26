import {THREE,load} from './gfx.js';
import {makeWorld} from './world.js';import {Post} from './post.js';import {Bike,WB} from './physics.js';import {LEVELS} from './levels.js';import {describe,Score} from './tricks.js';
import {Rig,dirtU} from './rig.js';import {Cam} from './camera.js';import {Particles} from './particles.js';import {Sound} from './audio.js';import {Input} from './input.js';import {Hud,Ui,fmt} from './hud.js';import {Bot} from './bot.js';import {fxU} from './dress.js';import {windU} from './veg.js';import {Replay} from './replay.js';
import {clamp,sstep} from './noise.js';
const NAMES=['Alpglühn','Eiskanal','Redline'];const canvas=document.getElementById('c');
const store={get(k,d){try{const v=localStorage.getItem('ds3.'+k);return v===null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('ds3.'+k,JSON.stringify(v))}catch(e){}}};
// new courses, new scores: keep the player's settings, drop every old result
try{for(const k of Object.keys(localStorage))if(k.startsWith('ds.')){const n=k.slice(3);if(['fp','snd','q'].includes(n)&&localStorage.getItem('ds3.'+n)===null)localStorage.setItem('ds3.'+n,localStorage.getItem(k));localStorage.removeItem(k)}}catch(e){}
const R=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFShadowMap;R.toneMapping=THREE.NoToneMapping;R.outputColorSpace=THREE.LinearSRGBColorSpace;
const P=new Post(R),cam=new Cam,hud=new Hud,ui=new Ui,snd=new Sound,score=new Score;cam.fp=store.get('fp',true);snd.vol=store.get('snd',1);
const rec=new Replay,found=new Set([].concat(store.get('found',[])));let rp=null;
const G=window.__game={rec,state:'load',W:null,b:null,rig:null,cam,score,snd,bot:null,P,R,q:1,fixed:0,stats:{ms:16},ts:1};
let fx={red:0,des:0,fade:1,fadeT:0},crashT=0,idle=0,finishT=0,run=null,trav=0;
// ---- resolution ----
const Q={s:1,acc:0,n:0,good:0,cap:1};
function size(){const w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio||1,2);const px=w*h*d*d,mx=8.4e6;const base=d*Math.min(1,Math.sqrt(mx/px));R.setPixelRatio(d);R.setSize(w,h,false);const k=(G.fixed||Q.s)*base*Math.max(1,Math.min(1.12,Math.sqrt(mx/(px*Math.min(1,mx/px)))));P.size(w*k,h*k);cam.c.aspect=w/h;G.pxh=h*k}
addEventListener('resize',size);
function adapt(dt){return;Q.acc+=dt;Q.n++;if(Q.acc<.7)return;const ms=Q.acc/Q.n*1000;G.stats.ms=ms;Q.acc=Q.n=0;if(ms>18.6&&Q.s>.5){Q.s=Math.max(.5,Q.s*(ms>26?.82:.92));Q.good=0;Q.back=(Q.back||0)+1;size()}else if(ms<17.4){Q.good++;if(Q.good>6*(1+(Q.back||0))&&Q.s<1){Q.s=Math.min(1,Q.s*1.06);Q.good=0;size()}}else Q.good=0;store.set('q',+Q.s.toFixed(3))}
// ---- world ----
let busy=false;const FX={kick:v=>{cam.shock=Math.max(cam.shock,Math.min(.5,v*22))}};
async function setWorld(L,force){rp=null;rec.reset();if(G.W&&G.W.L===L&&!force)return;busy=true;ui.load(.02);await new Promise(r=>setTimeout(r,60));
  if(G.W){G.parts.dispose();G.W.scene.remove(G.rig.root,cam.c);G.W.dispose();G.W=null;R.renderLists.dispose()}
  const W=await makeWorld(R,L,{},f=>ui.load(.04+f*.82));W.scene.add(cam.c,G.rig.root);G.parts=new Particles(W);
  G.rig.root.traverse(o=>{if(o.material)for(const m of[].concat(o.material))m.needsUpdate=true});
  dirtU.dirtC.value.set(...(W.id==='des'?[.36,.15,.07]:W.id==='ice'?[.10,.08,.055]:[.17,.11,.06]));dirtU.dirtW.value=W.id==='ice'?1:0;
  const b=G.b=new Bike(W.T,LEVELS[L].o);b.col=(x,y,z)=>W.hit(x,y,z);b.ev=onEvent;G.W=W;
  // compile and upload everything along the course before the first frame is shown
  b.reset(3,0);G.rig.setFP(cam.fp);G.rig.endRag();G.rig.update(b,.016);cam.reset();size();
  cam.update(b,G.rig,W.T,.016);W.update(cam.c.position,b.s,0,true);FX.cam=cam.c.position;FX.snd=null;FX.parts=null;W.feats&&W.feats(b,.016,FX);W.scene.traverse(o=>{if(o.material)for(const m of[].concat(o.material))for(const k of['map','normalMap'])if(m[k]&&m[k].image)R.initTexture(m[k])});await R.compileAsync(W.scene,cam.c).catch(()=>{});ui.load(.93);
  for(const s of[3,W.T.len*.3,W.T.len*.6,W.T.len*.9]){b.reset(s,0);G.rig.update(b,.016);cam.reset();cam.update(b,G.rig,W.T,.016);G.parts.land(b,1);G.parts.update(.016,cam.c);for(let i=0;i<12;i++)W.update(cam.c.position,s,.016,true);P.render(W.scene,cam.c,.016,{shutter:0,cut:true,...W.K.post});await new Promise(r=>setTimeout(r,0))}
  G.parts.clear();ui.load(1);busy=false}
function begin(s=3,v=3){const b=G.b;b.reset(s,v);G.rig.endRag();G.parts.clear();cam.reset();run.last=0;crashT=0;snd.muffle(false)}
function attract(){rp=null;rec.reset();G.state='menu';document.body.classList.remove('ride');hud.vis(false);run={crashes:0,tricks:0,best:null,stats:{}};G.attract=true;let i=0;const menuTr=[{flip:1},{tr:['sup']},{spin:360},{tr:['whip']},{tr:['noh']},{flip:1,tr:['bar']},{tr:['tab']},{tr:['can']},{spin:360,tr:['bar']}];G.bot=new Bot(G.W.T,j=>{const a=menuTr[i++%menuTr.length];return j.air>1.15?a:j.air>.8&&!a.flip&&!a.spin?a:null});begin(Math.min(40,G.W.T.len*.05),9);
  menu()}
const menu=()=>{ui.menu(LEVELS.map((l,k)=>({name:NAMES[k],best:store.get('best.'+l.id,0)})),G.W.L,async k=>{if(busy)return;snd.start();await setWorld(k);start()},()=>settings(menu))}
function start(){rp=null;rec.reset();ui.none();ui.load(null);G.attract=false;G.bot=null;G.state='ride';document.body.classList.add('ride');score.reset();hud.reset();hud.vis(true);run={crashes:0,tricks:0,fresh:0,best:null,uniq:new Set,t:0,maxAir:0};inp.clear();begin();store.set('lvl',G.W.L);fx.fade=1;fx.fadeT=0;snd.quiet(false)}
function pause(){if(G.state!=='ride'&&G.state!=='crash')return;G.prev=G.state;G.state='pause';document.body.classList.remove('ride');snd.suspend(true);inp.clear();pauseMenu()}
const VIEW=[()=>'View: '+(cam.fp?'First person':'Third person'),()=>view()],SOUND=[()=>'Sound: '+(snd.vol?'On':'Off'),()=>{snd.setVol(snd.vol?0:1);store.set('snd',snd.vol)}];
function settings(back){ui.settings([VIEW,SOUND],back)}
function pauseMenu(){ui.pause([['Resume',resume],['Restart',()=>{snd.suspend(false);start()}],VIEW,['Settings',()=>settings(pauseMenu)],['Levels',()=>{snd.suspend(false);attract()}]])}
function resume(){ui.none();G.state=G.prev;document.body.classList.add('ride');snd.suspend(false);inp.clear();last=0}
function view(){cam.toggle();if(!G.la)G.rig.setFP(cam.fp);store.set('fp',cam.fp)}
function finish(){G.state='finish';finishT=0;const id=G.W.id,clean=run.crashes===0&&run.tricks>0;let tot=score.total;if(clean)tot=Math.round(tot*1.2/10)*10;const old=store.get('best.'+id,0),nb=tot>old;if(nb)store.set('best.'+id,tot);fxU.cheer.value=1.6;snd.shot('cheer',.5,1,0,.3);
  setTimeout(()=>{if(G.state!=='finish')return;document.body.classList.remove('ride');hud.vis(false);if(rec.ok){rp=rec;rec.play(G.W);fx.fade=0;fx.fadeT=0}const rows=[];if(nb&&old)rows.push(['Previous',fmt(old)]);else if(!nb)rows.push(['Best',fmt(old)]);if(run.best)rows.push([run.best.name,fmt(run.best.pts)]);rows.push(['Tricks',run.uniq.size+'']);if(run.fresh)rows.push(['First time',run.fresh+'']);rows.push(clean?['No crashes','×1.2']:['Crashes',run.crashes+'']);
    const nx=(G.W.L+1)%3;ui.card({level:NAMES[G.W.L],tag:nb&&tot>0?'New best':'',score:tot,rows},[['Again',()=>start()],[NAMES[nx],async()=>{if(busy)return;await setWorld(nx);start()}],['Levels',()=>attract()]])},1900)}
function feature(name,pts){if(G.attract||G.state!=='ride')return;const o=score.feature(name,pts);hud.feat(o);hud.flow(o.flow)}
function cheer(v){fxU.cheer.value=1.2;const near=G.W.crowd?G.W.crowd(G.b.s):0;if(near>0)snd.shot('cheer',near*v,1,0,.4);if(G.W.id==='alp')snd.shot('cowbell',.25)}
// clearing a set piece pays on top of whatever trick went with it
function cleared(b){const T=G.W.T;for(const j of T.jumps){if(b.takeS<j.s0+3&&b.takeS>j.s0-4&&b.s>j.s0+j.xk){if(j.barn)return['Barn Drop',900];const r=T.rails[0];if(r&&r.j===j.id){const t=G.W.trainAt&&G.W.trainAt();const over=t&&t.d>-4&&t.d<150;return[over?'Train Gap':'Rail Gap',over?3000:1000]}if(j.big&&j===T.jumps[T.jumps.length-1])return['Mega Gap',1500]}}return null}
function respawn(){const[ns,vv]=G.W.T.spawn(crashS);begin(ns,vv);inp.st=0;G.state=G.attract?'menu':'ride';fx.fade=1;fx.fadeT=0;fx.red=0}
let crashS=0;
function onEvent(n,i){const b=G.b;if(!G.W||busy)return;
  if(n==='takeoff'){rec.takeoff();if(i.v>7)snd.shot('whoosh',.10+Math.min(.2,i.v*.009),.9)}
  else if(n==='pop'){snd.shot('suspension',.18+.2*i.e,1.25);cam.kick.pv+=.7*i.e;cam.kick.yv+=.9*i.e;cam.fv+=(i.snap?62:34)*i.e;if(i.snap){snd.shot('whoosh',.34,1.25);G.parts.land(b,.25)}}
  else if(n==='pump'){const e=clamp(i.e/2.2,.15,1);snd.pump(e);cam.fv+=24*e;cam.kick.yv+=.5*e}
  else if(n==='enter'){if(i.z.type==='loop')snd.shot('whoosh',.4,.7);else snd.shot('whoosh',.25,.55)}
  else if(n==='orbit'){snd.shot('whoosh',.4,1.05);cam.fv+=30;feature(i.n>1?'Full Pipe ×'+i.n:'Full Pipe',900+300*i.n)}
  else if(n==='exit'){if(i.z.type==='loop'){feature('Loop',2500);cam.fv+=50;cheer(.45)}else if(!i.n&&i.max>1.5)feature('Pipe Carve',Math.round(i.max*200))}
  else if(n==='bridge')feature('Rope Bridge',400)
  else if(n==='land'||n==='touch'){const e=clamp(i.vn/9,.06,1.25);snd.land(e,b.surf);G.parts.land(b,e);cam.land(i.vn,n==='land'?i.worst:0);
    if(n==='land'){const d=describe(b.tr,b.rot);if(i.fakie&&d.el.length)d.name+=' to Fakie';
      if(!G.attract&&G.state==='ride'){const o=score.land(d,i.q,i.air);run.maxAir=Math.max(run.maxAir,i.air);if(d.el.length){run.tricks++;run.uniq.add(o.name);if(!found.has(o.name)){found.add(o.name);o.first=1;run.fresh++;store.set('found',[...found])}if(!run.best||o.pts>run.best.pts){run.best=o;rec.mark()}hud.land(o);if(o.pts>2500){fxU.cheer.value=Math.min(1.4,.5+o.pts/9000);const near=G.W.crowd?G.W.crowd(b.s):0;if(near>0)snd.shot('cheer',near*clamp(o.pts/12000,.2,.55),1,0,.4)}}else hud.note(o);hud.flow(o.flow);const f=cleared(b);if(f)setTimeout(()=>feature(...f),d.el.length?1500:250)}
      if(i.q==='perfect')fx.flash=.0}
    }
  else if(n==='wall'){if(!G.attract&&G.state==='ride'){const o=score.wall(i);hud.note({...o,q:''});hud.flow(o.flow)}}
  else if(n==='manual'){if(!G.attract&&G.state==='ride'){const o=score.manual(i);if(o.pts>0){hud.note({...o,q:''});hud.flow(o.flow)}}}
  else if(n==='crash'){rec.cut();crashS=b.s;crashT=0;run.crashes++;snd.shot('crash',.9,1,0,.6);snd.thump(.9);snd.shot('grunt',.55);if(i.why==='hit')snd.shot('rocks',.6);snd.muffle(true);setTimeout(()=>snd.muffle(false),420);G.rig.startRag(b,i.info,G.W.T,{stop:i.why==='hit'});cam.shock=1.3;cam.kick.pv-=2.5;cam.kick.rv+=(Math.random()-.5)*6;fx.red=1;G.parts.body(b.p,b.v.x,b.v.z,3);if(!G.attract){score.crash();hud.crash();hud.flow(1);G.state='crash';const near=G.W.crowd?G.W.crowd(b.s):0;if(near>0)snd.shot('gasp',near*.5)}}}
const inp=new Input({menu:()=>!!ui.cur,blur:()=>{if(G.state==='ride'&&!G.noblur)pause()},mouse:(x,y)=>{if(G.state==='ride'||G.state==='crash')cam.mouse(x,y)},
  key:c=>{if(c==='Escape'){if(ui.back)ui.back();else if(G.state==='ride'||G.state==='crash')pause();else if(G.state==='pause')resume()}else if((c==='KeyV'||c==='KeyC')&&(G.state==='ride'||G.state==='crash'))view();else if(c==='KeyR'&&(G.state==='ride'||G.state==='crash'||G.state==='finish'))start();else if(G.state==='crash'&&crashT>.7&&(c==='Space'||c==='KeyW'))crashT=9}});
G.inp=inp;
// ---- frame ----
let last=0,dts=1/60;
function frame(now){requestAnimationFrame(frame);if(G.manual||!G.W||busy)return;const raw=last?(now-last)/1000:1/60;last=now;if(raw>.25){return}adapt(raw);dts+=(raw-dts)*(Math.abs(raw-dts)<.35*dts?.12:.6);tick(Math.min(dts,.05))}
function tick(rdt){const W=G.W,rig=G.rig,T=W.T;let b=G.b,dt=rdt*G.ts;if(G.state==='pause')return;
  const rag=!!rig.rag;
  if(rp){if(rp.left<.3)fx.fadeT=1;if(rp.left<=.02||(fx.fadeT&&fx.fade<.03)){rp.next();fx.fadeT=0}if(rp.step(dt)){rig.endRag();G.parts.clear();cam.reset();cam.lx=cam.ly=0}b=rp.f;fx.fade+=clamp((fx.fadeT?0:1)-fx.fade,-dt*4,dt*3);dt=rp.sdt}
  else if(!rag){const I=G.bot?G.bot.read(b):inp.read(dt,b.air);if(G.state==='finish'){I.pedal=false;I.brake=finishT>.4;I.jump=I.fwd=I.back=false;I.steer=0;for(const k in I.tr)I.tr[k]=0}b.step(dt,I);if(!G.attract&&(G.state==='ride'||G.state==='finish'))rec.push(b,dt)}
  else{crashT+=dt;if(rig.rag.imp>2.2&&rig.rag.t-(rig.rag.lt||-1)>.13){const e=clamp(rig.rag.imp/9,.1,1);rig.rag.lt=rig.rag.t;const c=W.id==='ice'&&Math.abs(b.d)<4;snd.shot(c?'land_concrete':'land_dirt',.55*e,1.1);if(e>.4)snd.shot('crash',.25*e,1.15);G.parts.body(rig.root.position,b.v.x*.4,b.v.z*.4,e*1.6);cam.shock=Math.max(cam.shock,e*.6)}rig.rag.imp=0}
  if(G.state==='ride'){run.t+=dt;if(b.air&&b.airT>.3){const d=describe(b.tr,b.rot);if(d.name)hud.air(d.name)}else if(b.fx)hud.air(T.zones[b.fx-1].type==='loop'?'Loop':b.zm>1.2?'Pipe Carve':'')||0;else if(b.wr>7)hud.air('Wallride');else if(b.man&&b.manT>.5)hud.air('Manual');else if(hud.live&&!b.air)hud.clear();if(b.s>T.len-12&&!b.air)finish()}
  if(G.state==='finish')finishT+=dt;
  if(G.attract&&b.s>T.len-16)begin(40,9);
  if(!rag&&b.speed()<.5&&G.state==='menu'){idle+=dt;if(idle>3){idle=0;begin(40,9)}}
  if(rag&&crashT>(G.attract?2.2:2.05)){fx.fadeT=1;if(fx.fade<.03)respawn()}
  if(!rp)fx.fade+=clamp((fx.fadeT?0:1)-fx.fade,-dt*7,dt*4.5);
  rig.sm.look=-cam.lx*.8;rig.update(b,dt);const show=G.attract||!!rp,O=rp?{orbit:(rp.n%4===1?-1:1)*(W.id==='ice'?.55-1.1*rp.k:2.5-3.1*rp.k)-(b.air&&b.airT>.12?.42:0),dist:1.0,h:W.id==='ice'?.35:.05}:G.attract?{orbit:Math.sin(trav*.17)*1.1+.5,dist:1.12,h:.1}:{};trav+=dt;const fp0=cam.fp;if(show)cam.fp=false;if(show!==G.la){G.la=show;rig.setFP(cam.fp);cam.cut=true}
  const cut=cam.update(b,rig,T,dt,O);cam.fp=fp0;if(rp)rp.shot(cam.c,b,rig);
  const C=cam.c;W.update(C.position,b.s,dt,cut);FX.cam=C.position;FX.snd=snd.ok?snd:null;FX.parts=G.parts;W.feats&&W.feats(b,dt,FX);if(!rag)G.parts.emit(b,dt);G.parts.update(dt,C,G.pxh);
  dirtU.dirtA.value+=((clamp(b.s/T.len,0,1)*.62+.08+Math.min(.25,run.crashes*.08))-dirtU.dirtA.value)*Math.min(1,dt*.7);
  fx.red*=Math.exp(-dt*2.6);const fpv=cam.fp&&!show;const v=b.speed(),sh=(fpv?.50:.42)*(.35+.75*sstep(3,20,v))+(b.air?.06*Math.min(1,b.w.length()/6):0);
  snd.update(b,{id:W.id,dt,rag,mute:rag||G.state==='menu'&&false});if((G.state==='menu'||rp)&&snd.ok&&!G.sq){snd.quiet(true);G.sq=1}else if(G.state!=='menu'&&!rp&&G.sq){snd.quiet(false);G.sq=0}
  hud.update(dt,score.total,clamp(b.s/(T.len-12),0,1));
  if(G.nr)return;const po=W.K.post;P.render(W.scene,C,dt,{shutter:sh,cut,...po,k:fpv?.62:.3,ca:fpv?.0042:.0016,fade:1-fx.fade,vig:(po.vig??.4)*(fpv?1:.7),fx:[fx.red*.45,fx.red*.10]})}
G.tick=tick;G.start=start;G.setWorld=setWorld;G.attractGo=attract;G.view=view;G.finish=finish;G.Bot=Bot;
(async()=>{ui.load(0);try{const f=snd.fetch();G.rig=await Rig.load();await setWorld(clamp(store.get('lvl',0)|0,0,2));attract();ui.load(null);G.ready=1;requestAnimationFrame(frame);await f}catch(e){console.error(e.stack||e);G.ready=2}})();
