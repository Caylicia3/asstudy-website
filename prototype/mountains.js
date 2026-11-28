/* Original procedural mountain material. No reference image pixels or external assets. */
(function () {
  'use strict';
  const root=document.documentElement;
  const canvas=document.createElement('canvas');canvas.id='mountain-material';canvas.setAttribute('aria-hidden','true');
  document.body.prepend(canvas);root.dataset.materialEngine='mountains';
  const ctx=canvas.getContext('2d');
  const key='asstudy.mountain-material.v1';
  let settings={style:'dashes',strength:.55,motion:{home:'dynamic',reader:'static'}};
  try{const saved=JSON.parse(localStorage.getItem(key));if(saved){if(['dots','dashes'].includes(saved.style))settings.style=saved.style;if(Number.isFinite(saved.strength))settings.strength=Math.max(.2,Math.min(.85,saved.strength));for(const page of ['home','reader'])if(['dynamic','static'].includes(saved.motion?.[page]))settings.motion[page]=saved.motion[page];}}catch{}
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let drift;
  function syncMotion(){
    const page=document.getElementById('reader-view').hidden?'home':'reader';
    const enabled=settings.motion[page]==='dynamic'&&!reduced.matches&&!document.hidden&&!root.classList.contains('texture-off');
    canvas.dataset.motion=enabled?'dynamic':'static';canvas.dataset.page=page;
    if(!enabled){drift?.cancel();drift=undefined;return;}
    if(!drift)drift=canvas.animate([
      {transform:'translate3d(-7px,3px,0) scale(1.025)'},
      {transform:'translate3d(7px,-3px,0) scale(1.025)'},
      {transform:'translate3d(-7px,3px,0) scale(1.025)'},
    ],{duration:24000,iterations:Infinity,easing:'ease-in-out'});
  }
  // Normalized profiles carry the mountain silhouette; small deterministic facets break smooth curves.
  const profiles=[
    [[0,.48],[.07,.41],[.13,.46],[.20,.36],[.25,.40],[.32,.30],[.37,.35],[.44,.32],[.52,.20],[.57,.29],[.61,.25],[.68,.38],[.73,.33],[.79,.41],[.86,.36],[.92,.43],[1,.39]],
    [[0,.69],[.07,.59],[.14,.62],[.23,.43],[.28,.51],[.33,.47],[.43,.59],[.51,.51],[.58,.56],[.67,.40],[.71,.46],[.78,.43],[.84,.57],[.91,.53],[1,.62]],
    [[0,.86],[.08,.77],[.16,.81],[.25,.69],[.32,.73],[.40,.60],[.45,.66],[.52,.62],[.62,.78],[.70,.72],[.77,.80],[.85,.63],[.91,.69],[1,.77]],
  ];
  function ridge(profile,x,layer){let i=1;while(i<profile.length-1&&x>profile[i][0])i++;const[a,b]=[profile[i-1],profile[i]],t=(x-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*t+Math.sin(x*153+layer*9)*.0035+Math.sin(x*61+layer*13)*.004;}
  function random(x,y){return (Math.sin(x*127.1+y*311.7)*43758.5453)%1+1;}
  let request=0;
  function draw(){
    request=0;
    const width=window.innerWidth,height=window.innerHeight,dpr=Math.min(window.devicePixelRatio||1,1.5);
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
    const off=root.classList.contains('texture-off')||window.matchMedia('(forced-colors: active)').matches;
    canvas.hidden=off;if(off)return;
    const styles=getComputedStyle(root),color=styles.getPropertyValue('--muted').trim();
    ctx.fillStyle=color;ctx.strokeStyle=color;ctx.lineCap='round';
    const spacing=9,buckets=Array.from({length:3},()=>Array.from({length:12},()=>new Path2D()));
    for(let col=0,x=5;x<width;col++,x+=spacing){
      const nx=x/width,heights=profiles.map((p,i)=>ridge(p,nx,i)*height);
      for(let row=0,y=5;y<height;row++,y+=spacing){
        let layer=-1;for(let i=0;i<3;i++)if(y>=heights[i])layer=i;if(layer<0)continue;
        const noise=random(col,row)%1;
        const density=[.42,.68,.88][layer];if(noise>density)continue;
        const edge=Math.min(1,(y-heights[layer])/20);
        const facet=.7+.3*Math.sin(nx*14+layer*2+(y/heights[layer])*.8)**2;
        // Quiet zones behind the hero heading and chart keep functional text clear.
        const quiet=(y/height<.5&&nx<.64)?.27:(y/height<.47&&nx>.74)?.5:1;
        const alpha=(.16+layer*.105)*edge*facet*quiet;
        const bucket=Math.max(0,Math.min(11,Math.round(alpha*24)));
        const path=buckets[layer][bucket],jitter=(noise-.5)*1.2;
        if(settings.style==='dots'){
          const radius=.55+layer*.23+noise*.15;path.moveTo(x+radius,y+jitter);path.arc(x,y+jitter,radius,0,Math.PI*2);
        }else{
          const length=2.5+layer*1.4+noise;path.moveTo(x-length/2,y+jitter);path.lineTo(x+length/2,y+jitter);
        }
      }
    }
    buckets.forEach((rows,layer)=>rows.forEach((path,index)=>{ctx.globalAlpha=(index/24)*settings.strength*1.6;ctx.lineWidth=.65+layer*.16;if(settings.style==='dots')ctx.fill(path);else ctx.stroke(path);}));
    ctx.globalAlpha=1;
    canvas.dataset.style=settings.style;canvas.dataset.layers='3';
  }
  function schedule(){if(!request)request=requestAnimationFrame(draw);}
  function save(){try{localStorage.setItem(key,JSON.stringify(settings));}catch{}schedule();syncMotion();}
  const select=document.getElementById('material-style'),strength=document.getElementById('material-strength'),label=document.getElementById('material-strength-label');
  if(select){select.value=settings.style;select.onchange=()=>{settings.style=select.value;save();};}
  if(strength){strength.value=settings.strength;label.textContent=Math.round(settings.strength*100)+'%';strength.oninput=()=>{settings.strength=Number(strength.value);label.textContent=Math.round(settings.strength*100)+'%';save();};}
  for(const page of ['home','reader']){const select=document.getElementById('mountain-motion-'+page);if(select){select.value=settings.motion[page];select.onchange=()=>{settings.motion[page]=select.value;save();};}}
  new MutationObserver(()=>{schedule();syncMotion();}).observe(root,{attributes:true,attributeFilter:['data-theme','class']});
  new MutationObserver(syncMotion).observe(document.getElementById('reader-view'),{attributes:true,attributeFilter:['hidden']});
  reduced.addEventListener('change',syncMotion);
  window.addEventListener('resize',schedule,{passive:true});
  document.addEventListener('visibilitychange',()=>{syncMotion();if(!document.hidden)schedule();});
  globalThis.ASStudyMountains=Object.freeze({redraw:schedule,getSettings:()=>structuredClone(settings)});schedule();syncMotion();
})();
