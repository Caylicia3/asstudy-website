(function(){
  const root=document.documentElement,key='asstudy.depth.v1',valid=new Set(['off','subtle','pronounced']);
  let mode='subtle',frame=0,latest;
  try{const saved=localStorage.getItem(key);if(valid.has(saved))mode=saved;}catch{}
  const select=document.getElementById('depth-mode');
  function reset(el){el?.style.removeProperty('--tilt-x');el?.style.removeProperty('--tilt-y');}
  function setMode(value){if(!valid.has(value))throw new TypeError('Unknown depth mode');mode=value;root.dataset.depth=mode;if(select)select.value=mode;try{localStorage.setItem(key,mode);}catch{}document.querySelectorAll('.theme-option').forEach(reset);}
  function paint(){frame=0;if(!latest||mode==='off'||document.hidden)return;const{element,x,y}=latest;if(!element.isConnected)return;const rect=element.getBoundingClientRect();const nx=Math.max(0,Math.min(1,(x-rect.left)/rect.width)),ny=Math.max(0,Math.min(1,(y-rect.top)/rect.height));element.style.setProperty('--light-x',nx*100+'%');element.style.setProperty('--light-y',ny*100+'%');if(mode==='pronounced'&&element.matches('.theme-option')&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&root.dataset.motion!=='off'){element.style.setProperty('--tilt-x',(0.5-ny)*2.4+'deg');element.style.setProperty('--tilt-y',(nx-.5)*2.4+'deg');}}
  document.addEventListener('pointermove',event=>{if(event.pointerType==='touch')return;const element=event.target.closest?.('.widget,.recent-document,.theme-option');if(latest?.element!==element)reset(latest?.element);latest=element?{element,x:event.clientX,y:event.clientY}:null;if(!frame)frame=requestAnimationFrame(paint);},{passive:true});
  window.addEventListener('blur',()=>{reset(latest?.element);latest=null;});
  if(select)select.onchange=()=>setMode(select.value);
  setMode(mode);globalThis.ASStudyDepth=Object.freeze({setMode,getMode:()=>mode});
})();
