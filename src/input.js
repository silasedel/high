const TK={KeyJ:'whip',KeyK:'bar',KeyL:'noh',KeyU:'sup',KeyI:'can',KeyO:'nac',KeyP:'xup',KeyN:'nof',KeyM:'tab',KeyH:'hee',KeyY:'tob',Comma:'tuck',Period:'ind'};
export class Input{
  constructor(on){this.k={};this.on=on;this.inp={pedal:false,brake:false,steer:0,jump:false,fwd:false,back:false,shift:false,tr:{}};this.st=0;
    addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey)return;const c=e.code;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab','Quote','Slash'].includes(c)&&!(on.menu&&on.menu()&&c==='Tab'))e.preventDefault();if(!e.repeat){this.k[c]=true;on.key&&on.key(c,e)}});
    addEventListener('keyup',e=>{this.k[e.code]=false});addEventListener('blur',()=>{this.k={};on.blur&&on.blur()});document.addEventListener('visibilitychange',()=>{if(document.hidden){this.k={};on.blur&&on.blur()}});
    addEventListener('mousemove',e=>on.mouse&&on.mouse(e.movementX||0,e.movementY||0))}
  read(dt,air){const k=this.k,i=this.inp,w=k.KeyW||k.ArrowUp,s=k.KeyS||k.ArrowDown,x=((k.KeyD||k.ArrowRight)?1:0)-((k.KeyA||k.ArrowLeft)?1:0);
    if(air)this.st=x;else{const r=x?(Math.sign(this.st)===-x?14:5.5):9;this.st+=Math.max(-r*dt,Math.min(r*dt,x-this.st))}
    i.steer=this.st;i.pedal=!!w;i.brake=!!s;i.fwd=!!w;i.back=!!s;i.jump=!!k.Space;i.shift=!!(k.ShiftLeft||k.ShiftRight);for(const c in TK)i.tr[TK[c]]=k[c]?1:0;return i}
  clear(){this.k={};this.st=0}
}
