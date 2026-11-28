// A travelling half-fan. Extra leaves recycle only while completely folded into
// the end stacks; the visible room and four surrounding leaves keep Unfold's shape.
import {smooth} from './vendor/unfold/fold.js';
export const N=12;
export const mod=(n,m)=>((n%m)+m)%m;
export const sourceRoom=p=>[0,2,3][mod(3-p,3)];
const distance=(p,f)=>mod(p-f+N/2,N)-N/2;
export const focusOf=(p,f)=>smooth(1-Math.abs(distance(p,f)));
export function foldedCycle(f,open){
 const first=Math.floor(f)-N/2,weights=[],reveals=[];let total=0,sum=0;
 for(let j=0;j<N;j++){
  const d=first+j-f,a=smooth(1-Math.abs(d));
  const w=((1-a)*Math.exp(-.9*Math.abs(d))+1e-4)*smooth(d+2)*smooth(3-d);
  weights.push(w);reveals.push(a);total+=w;sum+=a;
 }
 const rotation=(f-1)*1.2,angles=[rotation*open],gaps=[],walls=Array(N),floors=Array(N),active=Array(N).fill(false);
 for(let j=0;j<N;j++){const gap=(Math.PI/2*reveals[j]+(Math.PI-Math.PI/2*sum)*weights[j]/total)*open;gaps.push(gap);angles.push(angles[j]+gap);}
 for(let j=0;j<N;j++){
  const p=mod(first+j,N),a=angles[j],b=angles[j+1];
  walls[p]=a;floors[p]={a,b};
  if(gaps[j]>1e-7){active[p]=true;active[mod(p+1,N)]=true;}
 }
 const base=Math.floor(f),j=base-first,t=f-base;
 const center=(angles[j]+angles[j+1])/2,next=(angles[j+1]+angles[j+2])/2;
 return{walls,floors,active,rotation:rotation*open,viewAngle:center*(1-t)+next*t};
}
