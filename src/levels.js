import {Pen,Track} from './track.js';
import {noise2,fbm,ridged,sstep,lerp,clamp} from './noise.js';
import SP from './speeds.js';
const sgn=Math.sign,abs=Math.abs;
// ---------------------------------------------------------------- 1. ALPINE FLOW
function alp(sp){
  const p=new Pen(0);let i=0;const J=(o)=>{p.mark('cp');p.jump({v:sp[i]||12,...o});i++;return p};
  p.set({w:1.5,sf:0,bump:.25}).run(16,-2.5).run(30,-8,0,24);
  p.grade=-6;p.run(4,-6).roll(.42,9,3);
  p.run(34,-7,30);
  J({lip:9,land:-15,R:7,pop:0.3,after:-7});
  p.run(34,-8,-52);
  J({lip:12,land:-17,R:7,pop:0.4,after:-8});
  p.run(36,-9,46);p.grade=-7;p.roll(.55,10,2);p.run(10,-8);
  J({lip:16,land:-20,R:7,pop:0.5,after:-7,w:2.4});
  p.run(42,-9,-58);
  J({lip:21,land:-23,R:7.2,pop:0.5,after:-7,w:2.6});
  p.run(40,-9,50);
  p.mark('creek');J({lip:14,land:-20,R:7,pop:0.4,shape:'gap',depth:1.7,woodRamp:4.2,after:-7});
  p.run(26,-8,-22);
  J({lip:24,land:-25,R:7.4,pop:0.6,after:-8,w:2.7});
  p.run(40,-8,48);p.grade=-8;p.roll(.6,10,2);p.run(12,-8);
  J({lip:10,land:-17,R:7,pop:0.3,after:-7});
  p.run(16,-7);
  J({lip:18,land:-21,R:7,pop:0.5,after:-8,w:2.4});
  p.run(40,-9,-40);p.run(8,-6);p.mark('barn');
  J({lip:9,land:-21,R:12,pre:17,pop:0.4,shape:'gap',depth:2.6,woodRamp:18,after:-8,w:2.3,barn:1});
  p.run(34,-9,-30);
  J({lip:16,land:-21,R:7,pop:0.5,after:-8,w:2.4});
  p.run(38,-9,44);p.grade=-8;p.roll(.6,11,2);p.run(16,-9,-14);
  J({lip:27,land:-28,R:8,pop:0.6,after:-8,w:2.7});
  p.run(48,-11,-30);p.run(26,-19);p.run(6,-14);
  p.mark('mega');J({lip:36,land:-36,R:11,hard:8,pop:0.9,after:-7,w:3.4,big:1,Rout:24});
  p.run(26,-7,18);p.run(40,-3);p.run(34,-1);
  const def={id:'alp',name:'ALPGLÜHN',psi0:.0,bermH:1.5,bermV:120,under:.25,blend:1.0,side:1.25,micro:.022,trailSurf:0,offSurf:4,rut:1,
    bumps:(s,d,x,z)=>.10*noise2(x*.9,z*.9)+.05*noise2(x*2.6,z*2.6),
    natural(s,d,x,z){const a=abs(d),far=sstep(6,60,a);let h=d>0?-.20*d-.0016*d*d*sstep(20,200,d):-.30*d+.0009*d*d;h=d>0?Math.max(h,-150-d*.12):Math.min(h,120+a*.1);
      h+=.16*noise2(x*.35,z*.35)*sstep(1.5,5,a)+.55*noise2(x*.085,z*.085)*sstep(3,14,a)+far*5.5*fbm(x*.017,z*.017,3)+sstep(40,160,a)*16*fbm(x*.0062+3,z*.0062,3);return h}};
  return new Track(p,def)}
// ---------------------------------------------------------------- 2. ABANDONED BOBSLED RUN
function ice(sp){
  const p=new Pen(0);let i=0;const J=(o)=>{p.mark('cp');p.jump({v:sp[i]||13,...o});i++;return p};
  p.set({w:2.2,sf:0,ch:1,bump:0}).run(20,-2).run(34,-12,0,26);
  p.run(42,-8,58);p.run(12,-8);p.run(46,-8,-74);p.run(10,-7);
  p.mark('break1');J({lip:13,land:-18,R:8,shape:'gap',depth:2.6,pop:0.4,after:-9,broken:1});
  p.run(48,-9,70);p.run(8,-9);
  J({lip:18,land:-22,R:8,shape:'gap',depth:3.2,pop:0.5,after:-9,broken:1});
  p.run(30,-9,-34);
  p.mark('woods').set({ch:0,w:1.4,bump:1}).run(46,-10,-40);p.grade=-8;p.roll(.55,9.5,2);p.run(20,-10,22);
  J({lip:20,land:-21,R:6.8,pop:0.5,after:-9,w:1.9,woodRamp:4.5,shape:'gap',depth:1.6});
  p.run(40,-11,34);
  J({lip:-3,land:-30,R:14,hard:9,pop:0.4,shape:'gap',depth:.4,after:-9,w:1.9,rock:1});
  p.run(30,-10,-26);
  J({lip:24,land:-24,R:7,pop:0.5,after:-9,w:2.1});
  p.run(24,-9,-18);p.set({ch:1,w:2.2,bump:0}).run(34,-9,-26);
  p.run(50,-9,82);p.run(8,-9);
  J({lip:25,land:-26,R:8.5,shape:'gap',depth:4,pop:0.6,after:-9,broken:1});
  p.run(18,-9).mark('pipe').pipe(84,-26).run(10,-9);
  p.run(50,-9,-84);p.run(46,-9,72);p.run(10,-9);
  J({lip:16,land:-20,R:8,shape:'table',pop:0.4,after:-9});
  p.run(36,-9,-44);p.run(10,-9);
  J({lip:27,land:-28,R:8.6,shape:'gap',depth:4.4,pop:0.6,after:-10,broken:1});
  p.mark('sled').run(52,-11,64);p.run(34,-20);p.run(6,-15);
  p.mark('mega');J({lip:38,land:-39,R:12,hard:8,Rout:24,shape:'gap',depth:5,pop:0.7,after:-8,broken:1,big:1});
  p.run(34,-6,-16);p.run(40,-3);p.run(26,-1);
  const def={id:'ice',name:'EISKANAL',psi0:0,chFlat:1.25,chR:2.3,chWall:1.75,bermH:1.2,bermV:110,under:.9,blend:1.2,side:1.1,micro:.018,trailSurf:0,offSurf:4,rut:1,
    wallVar:(s,d,k)=>{const o=-sgn(k)*d>0?1:0;return o*Math.min(1.7,abs(k)*62)},
    bumps:(s,d,x,z)=>{const r=noise2(x*.55+z*.35,z*.12-x*.05);return .05*noise2(x*1.7,z*1.7)+.07*Math.max(0,1-abs(r)*9)+.09*noise2(x*.8,z*.8)},
    natural(s,d,x,z){const a=abs(d);let h=-.13*d+(d<0?.0008*d*d:-.0008*d*d);h=clamp(h,-90-a*.1,70+a*.1);h+=.22*noise2(x*.32,z*.32)*sstep(1.5,5,a)+.9*noise2(x*.07,z*.07)*sstep(3,12,a)+sstep(6,60,a)*5*fbm(x*.02,z*.02,3)+sstep(40,160,a)*18*fbm(x*.007+3,z*.007,3);return h}};
  return new Track(p,def)}
// ---------------------------------------------------------------- 3. RED ROCK
function des(sp){
  const p=new Pen(0);let i=0;const J=(o)=>{p.mark('cp');p.jump({v:sp[i]||16,...o});i++;return p};
  p.set({w:1.5,sf:1,bump:.35}).run(18,-3).run(24,-23,0,16).run(12,-10,0,20);
  J({lip:1,land:-30,R:16,shape:'gap',depth:.5,pop:0.5,after:-9,w:2.0,rock:1});
  p.run(40,-11,38);
  J({lip:24,land:-30,R:8.4,pop:0.6,after:-10,w:2.2});
  p.run(34,-10,-46);p.mark('garden').set({bump:1.25}).run(34,-11,-10).set({bump:.35});
  J({lip:-1,land:-31,R:18,hard:9,shape:'gap',depth:.6,pop:0.5,after:-11,w:2.0,rock:1});
  p.run(36,-13,44).run(12,-16);
  p.mark('canyon');J({lip:32,land:-36,R:10,hard:9,shape:'canyon',depth:3,canyon:19,pop:0.7,after:-10,w:2.1,woodRamp:9,big:1});
  p.mark('ridge').run(22,-4).run(58,-7,-44).run(30,-11,22).run(8,-14).mark('bridge').bridge(38,-2).run(14,-9);
  J({lip:30,land:-35,R:9.2,pop:0.7,after:-10,w:2.2,hard:9});
  p.run(20,-10);
  J({lip:22,land:-30,R:8.6,pop:0.6,after:-11,w:2.0});
  p.run(24,-11,-10).run(26,-18).run(16,-7).mark('loop').loop().run(14,-7);
  p.set({bump:1.15}).run(42,-13,-34).set({bump:.3}).run(16,-12,8);
  p.mark('train');J({lip:30,land:-36,R:9.8,hard:9,shape:'canyon',depth:6.2,rail:1,pop:0.8,after:-11,w:2.2,woodRamp:8});
  p.run(12,-8).run(50,-11,-46);
  J({lip:-4,land:-33,R:18,hard:9,shape:'gap',depth:.6,pop:0.5,after:-11,w:2.0,rock:1});
  p.run(44,-13,40).run(16,-16);
  J({lip:37,land:-41,R:10.5,hard:9,pop:0.8,after:-11,w:2.4});
  p.run(18,-5).run(52,-12,-30).run(40,-26).run(6,-20);
  p.mark('mega');J({lip:42,land:-45,R:14,Rout:26,hard:9,pop:0.9,after:-8,w:3,big:1,woodRamp:8.5});
  p.run(34,-7,14);p.run(50,-3);p.run(40,-.5);
  const def={id:'des',name:'REDLINE',psi0:0,bermH:1.5,bermV:170,under:.6,blend:.9,side:.95,micro:.02,trailSurf:1,offSurf:4,rut:.6,
    bumps:(s,d,x,z)=>{const c=noise2(x*.75,z*.75);return .09*noise2(x*1.5,z*1.5)+.13*sstep(.1,.35,c)+.05*noise2(x*3.1,z*3.1)},
    natural(s,d,x,z){const a=abs(d),e=Math.max(0,a-3);const R=ridged(x*.03+7,z*.021,4);
      let h=-.42*e*sstep(0,12,e)-.0042*e*e;h=Math.max(h,-46-.05*a);h-=sstep(4,30,a)*(R-.55)*13;h+=sstep(60,170,a)*(34*Math.max(0,fbm(x*.0095+2,z*.0095,3)+.12)*3-6);
      const st=4.2,q=h/st,f=Math.floor(q),r=q-f;h=lerp(h,(f+sstep(.55,1,r))*st,sstep(6,18,a)*.72);
      h+=.22*noise2(x*.4,z*.4)*sstep(1.5,4,a)+.5*noise2(x*.12,z*.12)*sstep(3,10,a);return h}};
  return new Track(p,def)}
export const LEVELS=[{id:'alp',make:alp,o:{assist:.75,vPed:11.5}},{id:'ice',make:ice,o:{assist:.62,vPed:12.8}},{id:'des',make:des,o:{assist:.55,vPed:13.2}}];
export function build(i,sp){const L=LEVELS[i];return L.make(sp||SP[L.id]||[])}
