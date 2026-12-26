// Stretches the bike rides on a free-standing surface instead of the ground: the vertical loop and the full pipe.
// DOM-free. A zone maps (u along, v across) to a point, a normal and the two tangents. For the loop v is metres
// from the centre line, for the pipe it is the angle around the wall (0 = floor, unwrapped).
import {clamp,lerp,sstep} from './noise.js';
const DU=.1;
export const zoneShape=(z,T)=>z.type==='loop'?loop(z,T):pipe(z,T);
function loop(z,T){
  const p0=T.pos(z.a,0,{}),p1=T.pos(z.b,0,{}),y0=T.at(T.Y,z.a),y1=T.at(T.Y,z.b),psi=T.at(T.psi,z.a),th=Math.atan2(T.at(T.Y,z.a)-T.at(T.Y,z.a-1),1);
  const F=[Math.sin(psi)*Math.cos(th),Math.sin(th),-Math.cos(psi)*Math.cos(th)],R=[Math.cos(psi),0,Math.sin(psi)],U=cr(R,F);
  const D=[p1.x-p0.x,y1-y0,p1.z-p0.z],dx=dot(D,F),J=dot(D,R),N=1200;
  const kp=u=>sstep(0,.36,u)*(1-sstep(.64,1,u))*(1+.12*Math.sin(Math.PI*u)**8);let I=0;for(let i=0;i<N;i++)I+=kp((i+.5)/N)/N;
  const X=[0],Y=[0];let a=0,x=0,y=0;for(let i=0;i<N;i++){const k=kp((i+.5)/N)/I*Math.PI*2;a+=k/N/2;x+=Math.cos(a)/N;y+=Math.sin(a)/N;a+=k/N/2;X.push(x);Y.push(y)}
  const S=dx/x,yc=dot(D,U)-y*S,pts=[];for(let i=0;i<=N;i++){const u=i/N,l=J*sstep(.1,.9,u),X0=X[i]*S,Y0=Y[i]*S+yc*u;pts.push([p0.x+F[0]*X0+U[0]*Y0+R[0]*l,y0+F[1]*X0+U[1]*Y0,p0.z+F[2]*X0+U[2]*Y0+R[2]*l])}
  const len=[0];for(let i=1;i<=N;i++)len.push(len[i-1]+Math.hypot(...pts[i].map((q,k)=>q-pts[i-1][k])));const L=len[N],n=Math.ceil(L/DU),P=[];let j=0;for(let i=0;i<=n;i++){const l=L*i/n;while(j<N-1&&len[j+1]<l)j++;const f=(l-len[j])/(len[j+1]-len[j]);P.push(pts[j].map((q,k)=>lerp(q,pts[j+1][k],f)))}
  const h=L/n,A=P.map((_,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(n,i+1)];const t=nm(b.map((q,k)=>q-a[k])),d=dot(R,t),r=nm(R.map((q,k)=>q-d*t[k]));return{p:P[i],t,r,n:cr(r,t),k:0}});
  A.forEach((q,i)=>{const a=A[Math.max(0,i-1)].t,b=A[Math.min(n,i+1)].t;q.k=dot(b.map((x,k)=>(x-a[k])/((Math.min(n,i+1)-Math.max(0,i-1))*h)),q.n)});
  z.L=L;z.top=Math.max(...P.map(q=>q[1]))-y0;z.kTop=A[n>>1].k;z.rows=A;
  z.sAt=u=>z.a+(z.b-z.a)*clamp(u/L,0,1);z.dAt=v=>v;
  z.at=(u,v,o)=>{const f=clamp(u,0,L)/h,i=Math.min(n-1,f|0),t=f-i,a=A[i],b=A[i+1],e=u-clamp(u,0,L);const m=(k,c)=>a[k][c]+(b[k][c]-a[k][c])*t;o.tx=m('t',0);o.ty=m('t',1);o.tz=m('t',2);o.rx=m('r',0);o.ry=m('r',1);o.rz=m('r',2);o.nx=m('n',0);o.ny=m('n',1);o.nz=m('n',2);o.k=e?0:lerp(a.k,b.k,t);
    o.px=m('p',0)+o.tx*e+o.rx*v;o.py=m('p',1)+o.ty*e+o.ry*v;o.pz=m('p',2)+o.tz*e+o.rz*v;return o};
  return z}
function pipe(z,T){const q={};z.L=z.b-z.a;const R=z.R;
  z.sAt=u=>z.a+u;z.dAt=v=>R*Math.sin(v);
  z.at=(u,v,o)=>{const s=z.a+u,psi=T.at(T.psi,clamp(s,0,T.len)),g=(T.at(T.Y,s+1)-T.at(T.Y,s-1))/2,c=1/Math.hypot(1,g);T.pos(s,0,q);const tx=Math.sin(psi)*c,ty=g*c,tz=-Math.cos(psi)*c,rx=Math.cos(psi),rz=Math.sin(psi);
    const ux=-rz*ty,uy=rz*tx-rx*tz,uz=rx*ty,cs=Math.cos(v),sn=Math.sin(v);o.tx=tx;o.ty=ty;o.tz=tz;o.rx=rx*cs+ux*sn;o.ry=uy*sn;o.rz=rz*cs+uz*sn;o.nx=ux*cs-rx*sn;o.ny=uy*cs;o.nz=uz*cs-rz*sn;
    o.px=q.x+ux*R-o.nx*R;o.py=T.at(T.Y,s)+uy*R-o.ny*R;o.pz=q.z+uz*R-o.nz*R;o.k=0;return o};
  return z}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nm=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)};
