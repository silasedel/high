// Small deterministic noise toolkit (no dependencies, usable in node).
export function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}}
const P=new Uint8Array(512);{const r=rng(1337),p=[...Array(256).keys()];for(let i=255;i>0;i--){const j=(r()*(i+1))|0;[p[i],p[j]]=[p[j],p[i]]}for(let i=0;i<512;i++)P[i]=p[i&255]}
const G=[];for(let i=0;i<16;i++){const a=i/16*Math.PI*2;G.push([Math.cos(a)*1.45,Math.sin(a)*1.45])}
const fade=t=>t*t*t*(t*(t*6-15)+10);
export function noise2(x,y){const X=Math.floor(x),Y=Math.floor(y),fx=x-X,fy=y-Y,xi=X&255,yi=Y&255;
  const g=(a,b,c,d)=>{const q=G[P[P[a]+b]&15];return q[0]*c+q[1]*d};
  const u=fade(fx),v=fade(fy),a=g(xi,yi,fx,fy),b=g((xi+1)&255,yi,fx-1,fy),c=g(xi,(yi+1)&255,fx,fy-1),d=g((xi+1)&255,(yi+1)&255,fx-1,fy-1);
  const l=a+(b-a)*u,r=c+(d-c)*u;return l+(r-l)*v}
export function fbm(x,y,o=4,l=2.03,g=.5){let s=0,a=1,t=0;for(let i=0;i<o;i++){s+=a*noise2(x,y);t+=a;a*=g;const nx=x*l*.8-y*l*.6+17.3;y=x*l*.6+y*l*.8-9.1;x=nx}return s/t}
export function ridged(x,y,o=4){let s=0,a=1,t=0;for(let i=0;i<o;i++){const n=1-Math.abs(noise2(x,y));s+=a*n*n;t+=a;a*=.5;const nx=x*1.62-y*1.22+5.2;y=x*1.22+y*1.62+3.7;x=nx}return s/t}
export const clamp=(x,a,b)=>x<a?a:x>b?b:x;
export const lerp=(a,b,t)=>a+(b-a)*t;
export const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
