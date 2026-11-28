// A carousel book with two repeated sets of three rooms. A continuous focus
// travels through the ring without rewinding at logical page 3 -> page 1.
export const ROOM_COUNT=6;
const TAU=Math.PI*2,RIGHT=Math.PI/2;
export const mod=(n,m)=>((n%m)+m)%m;
const smooth=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)};
const distance=(room,focus)=>mod(room-focus+ROOM_COUNT/2,ROOM_COUNT)-ROOM_COUNT/2;
export const roomFocus=(room,focus)=>smooth(1-Math.abs(distance(room,focus)));
export const roomSource=room=>[0,2,3][mod(3-room,3)];
export function ringAngles(focus,open){
 const b=[],g=[];let sb=0,sg=0;
 for(let p=0;p<ROOM_COUNT;p++){const d=Math.abs(distance(p,focus)),a=roomFocus(p,focus),w=(1-a)*(.2+Math.exp(-.5*d));b.push(a);g.push(w);sb+=a;sg+=w;}
 const phi=[0],rest=TAU-RIGHT*sb,gaps=b.map((v,p)=>RIGHT*v+rest*g[p]/sg);
 // A folded square's walls may open at most 90 degrees. Redistribute the small
 // overshoot produced while the focus moves between rooms into the other gaps.
 for(let pass=0;pass<ROOM_COUNT;pass++){let excess=0;for(let p=0;p<ROOM_COUNT;p++)if(gaps[p]>RIGHT){excess+=gaps[p]-RIGHT;gaps[p]=RIGHT}if(excess<1e-12)break;const free=gaps.map((v,p)=>v<RIGHT-1e-12?p:-1).filter(p=>p>=0);for(const p of free)gaps[p]+=excess/free.length;}
 for(let p=0;p<ROOM_COUNT;p++)phi.push(phi[p]+gaps[p]*open);
 return phi;
}
export function ringFocusAngle(phi,focus){
 const base=Math.floor(focus),fraction=focus-base,span=phi.at(-1);
 const middle=index=>{const p=mod(index,ROOM_COUNT);return(phi[p]+phi[p+1])/2+Math.floor(index/ROOM_COUNT)*span};
 return middle(base)*(1-fraction)+middle(base+1)*fraction;
}
