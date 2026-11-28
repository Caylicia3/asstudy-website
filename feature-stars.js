// One continuous sky behind features and statistics, including their transition.
window.mountFeatureStars=function(host){
host=host.closest('.cosmos')||host;
if(host.querySelector('.cosmos-sky'))return{video:host.querySelector('.feature-starfield')};
const sky=document.createElement('div');sky.className='cosmos-sky';sky.setAttribute('aria-hidden','true');
const video=document.createElement('video');video.className='feature-starfield';video.muted=true;video.loop=true;video.playsInline=true;video.preload='auto';video.setAttribute('aria-hidden','true');video.src='assets/purple-stars.mp4';video.poster='assets/purple-stars-poster.jpg';sky.append(video);host.prepend(sky);const reduced=matchMedia('(prefers-reduced-motion:reduce)');let visible=false;
// The rounded site shell clips overflow, so native sticky uses that shell's scroll
// container. Keep the single video aligned to the viewport with one update per scroll.
let scrollFrame=0;
function align(){scrollFrame=0;const r=host.getBoundingClientRect(),y=Math.max(0,Math.min(-r.top,r.height-innerHeight));video.style.transform=`translate3d(0,${y}px,0)`}
function scheduleAlign(){if(!scrollFrame)scrollFrame=requestAnimationFrame(align)}
addEventListener('scroll',scheduleAlign,{passive:true});addEventListener('resize',scheduleAlign);new ResizeObserver(scheduleAlign).observe(host);align();
function sync(){if(visible&&!document.hidden&&!reduced.matches)video.play().catch(()=>{});else video.pause()}
new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync()},{rootMargin:'100px'}).observe(host);document.addEventListener('visibilitychange',sync);reduced.addEventListener('change',sync);video.addEventListener('loadeddata',sync);return{video};
};
