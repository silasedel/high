import {THREE,setAtmosphere,Shadows,json,glb,tex} from './gfx.js';
import {makeSky,Far} from './sky.js';
import {makeTerrain,patchChannel,channelAttr} from './terrain.js';
import {build,LEVELS} from './levels.js';
import {dress} from './dress.js';
const nrm=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)};
const sunAt=(az,el)=>{const a=az*Math.PI/180,e=el*Math.PI/180;return[Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e)]}; // az: clockwise from the start heading
export const LOOK={
  alp:{sky:'alp',sunAz:62,sunEl:41,sunC:[1,.93,.82],sunI:15,exp:.92,disc:[1,.95,.85],haze:[1.2,1.42,1.8],hazeK:.26,ground:[.35,.42,.2],envI:.9,tint:[.94,1,1.1],
    atm:{fogC:[1.02,1.25,1.62],fogS:[2.1,1.9,1.55],A:.00012,B:.0045,U:.00002,sunMix:.55,sunPow:7},far:'alp',farO:{scale:.62,high:1},farS:{amb:[.5,.62,.9],tint:[1,.86,.9],sat:.74,forest:1},
    layers:['aerial_grass_rock','park_dirt','rock_face','rocky_trail','leafy_grass'],
    post:{expo:.79,key:.46,sat:1.22,con:1.29,wb:[1.04,1,.96],lift:[0,.001,.005],bloom:.05,vig:.34},wind:.8},
  ice:{sky:'over',sunAz:-38,sunEl:27,sunC:[1,.9,.78],sunI:4.6,exp:.95,disc:[.9,.8,.65],haze:[.86,.9,.95],hazeK:.75,ground:[.2,.16,.1],envI:.95,tint:[1,1,1.02],
    atm:{fogC:[.78,.84,.92],fogS:[1.25,1.13,.95],A:.0052,B:.012,U:.0004,sunMix:.7,sunPow:5},far:'mist',farO:{scale:.6},farS:{amb:[.7,.75,.85],forest:1},
    layers:['forest_leaves_02','brown_mud_leaves_01','mossy_rock','dirty_concrete','cracked_concrete','concrete_moss'],wet:1,
    post:{expo:.94,key:.42,sat:1.04,con:1.27,wb:[1,1.0,1.02],lift:[.004,.008,.014],bloom:.075,vig:.5},wind:.45},
  des:{sky:'des',sunAz:-58,sunEl:14,sunC:[1,.66,.38],sunI:14,exp:.9,disc:[1,.72,.42],haze:[2.0,1.45,.95],hazeK:.38,ground:[.5,.26,.15],envI:.8,tint:[1.02,1,1],
    atm:{fogC:[1.12,.92,.86],fogS:[3.4,2.0,1.0],A:.00026,B:.004,U:.00005,sunMix:.8,sunPow:6},far:'des',farO:{scale:.62,high:1},farS:{amb:[.5,.48,.6],tint:[.9,1.05,1.1],sat:.72},
    layers:['red_sand','red_dirt_mud_01','sandstone_cracks','cliff_side','red_mud_stones'],
    post:{expo:.67,key:.42,sat:1.16,con:1.27,wb:[1.02,1,.98],lift:[.006,.002,.006],bloom:.07,vig:.42},wind:1}};
export async function makeWorld(renderer,L,o={},prog=()=>{}){
  const id=LEVELS[L].id,K=LOOK[id],T=build(L);const scene=new THREE.Scene;const sun=sunAt(K.sunAz,K.sunEl);
  setAtmosphere({sun,...K.atm});const tick=async f=>{prog(f);await new Promise(r=>setTimeout(r,0))};
  const info=await json('assets/sky/info.json');const s0=info[K.sky].sun;const phi=Math.atan2(s0[2],s0[0]),ph=Math.atan2(sun[2],sun[0]);
  const sky=await makeSky(renderer,scene,K.sky,info,{sun:id==='des'?sunAt(K.sunAz,7.6):sun,exp:K.exp,rot:(phi-ph)/(Math.PI*2),disc:K.disc.map(x=>x*(id==='ice'?.35:1)),haze:K.haze,hazeK:K.hazeK,ground:K.ground,envI:K.envI,tint:K.tint});
  scene.fog=new THREE.FogExp2(0x888888,T.at(T.Y,T.len));await tick(.08);
  const far=await Far.load(K.far,T,K.farO);const fm=far.mesh(T,{sun,sunC:K.sunC.map(x=>x*K.sunI),...K.farS});scene.add(fm);await tick(.16);
  const W={id,L,T,scene,sky,far,K,sun:new THREE.Vector3(...sun),fm};
  W.shadows=new Shadows(scene,sun,new THREE.Color(...K.sunC),K.sunI);
  const ter=await makeTerrain(T,far,{key:id,layers:K.layers,wet:K.wet,nk:id==='des'?1.15:1},f=>tick(.16+.34*f));if(id==='ice'){patchChannel(ter.mat,T);for(const m of[...ter.inner,...ter.outer])channelAttr(T,m.geometry)}scene.add(ter.grp);W.ter=ter;
  if(!o.bare)await dress(W,renderer,f=>tick(.5+.42*f));
  W.update=(cam,s,dt,force)=>{W.shadows.update(cam,force);ter.update(cam);W.dressUpdate&&W.dressUpdate(cam,s,dt,force)};
  W.dispose=()=>{W.shadows.dispose();ter.dispose();sky.dispose();fm.geometry.dispose();fm.material.dispose();W.dressDispose&&W.dressDispose();scene.environment=null};return W}
