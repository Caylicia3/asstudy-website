(function(){
  const defaults={nav:240,chat:380,hidden:false};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function fit(s,w){w=Math.max(720,w);const hidden=Boolean(s.hidden);let chat=clamp(Number.isFinite(s.chat)?s.chat:380,280,Math.min(620,w-(hidden?0:172)-250-(hidden?7:14)));let nav=clamp(Number.isFinite(s.nav)?s.nav:240,172,Math.min(420,w-280-264));if(!hidden)nav=Math.min(nav,w-chat-264);return{nav,chat,hidden};}
  function resize(s,side,delta,w){w=Math.max(720,w);return side==='left'?{...s,nav:clamp(s.nav+delta,172,Math.min(420,w-s.chat-264))}:{...s,chat:clamp(s.chat-delta,280,Math.min(620,w-(s.hidden?0:s.nav)-(s.hidden?257:264)))};}
  const zoom=(v,delta)=>clamp(Math.round((v+delta)*100)/100,.7,1.8);
  globalThis.ASStudyLayout={defaults,fit,resize,zoom};
})();
