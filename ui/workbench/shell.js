// Production shell. Visual layout adapted from the approved V2; no sample data.
(() => {
 'use strict';
 // The overview embeds this same-origin workspace; keep all desktop calls in the parent preload.
 if(!window.studyDesktop&&window.parent!==window){try{if(window.parent.studyDesktop)window.studyDesktop=window.parent.studyDesktop;}catch{}}
 const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
 Object.assign(window.LUCIDE_ICONS,window.LUCIDE_EXTRA||{});
 const app=$('#app'),palette=['#9385F6','#6A57F2','#5340D3','#3E2BAA'];
 const icons=(root=document)=>root.querySelectorAll('[data-icon]').forEach(n=>{n.innerHTML=window.LUCIDE_ICONS[n.dataset.icon]||'';});
 let timer,width=320,drag,documentZoom=1,chatZoom=1,navZoom=1;
 function notify(message){clearTimeout(timer);$('#toast').textContent=message;$('#toast').hidden=false;timer=setTimeout(()=>$('#toast').hidden=true,6500);}
 const iconButton=(id,icon,label)=>{const b=document.createElement('button');b.id=id;b.type='button';b.className='icon';b.dataset.icon=icon;b.setAttribute('aria-label',label);b.title=label;return b;};
 const selectionHost=document.createElement('div');selectionHost.id='selection-actions';$('.document-toolbar').append(selectionHost);
 const layoutTools=document.createElement('div');layoutTools.className='panel-tools';layoutTools.id='layout-tools';$('.document-tabs').append(layoutTools);
 const projectToggle=iconButton('projects-toggle','folders','显示 / 隐藏项目栏');layoutTools.append(projectToggle);
 const workbenchToggle=iconButton('workbench-hide','panel-left-close','隐藏工作台，展开聊天');layoutTools.append(workbenchToggle);
 const workbenchRestore=iconButton('workbench-restore','panel-left-open','恢复工作台');workbenchRestore.hidden=true;$('.chat-header').append(workbenchRestore);
 function setChatOnly(value){app.classList.toggle('workbench-hidden',value);$('.workbench').inert=value;workbenchRestore.hidden=!value;if(value){showChat();workbenchRestore.focus();}else{layout();workbenchToggle.focus();}}
 workbenchToggle.onclick=()=>setChatOnly(true);workbenchRestore.onclick=()=>setChatOnly(false);
 const branch=iconButton('discussion-unavailable','git-branch','独立讨论：后续提供');branch.disabled=true;layoutTools.append(branch);
 const chatZoomButton=document.createElement('button');chatZoomButton.id='chat-zoom';chatZoomButton.type='button';chatZoomButton.textContent='100%';chatZoomButton.title='重置聊天缩放';$('.chat-header').append(chatZoomButton);
 const chatDismiss=iconButton('chat-dismiss','panel-right-close','收起聊天');$('.chat-header').append(chatDismiss);chatDismiss.onclick=()=>{if(app.classList.contains('workbench-hidden'))setChatOnly(false);app.classList.add('chat-hidden');layout();};
 const navZoomButton=document.createElement('button');navZoomButton.id='navigation-zoom';navZoomButton.type='button';navZoomButton.textContent='100%';navZoomButton.title='重置目录缩放';$('#outline .panel-tools').append(navZoomButton);
 const splitter=document.createElement('div');splitter.id='ai-splitter';splitter.className='ai-splitter';splitter.role='separator';splitter.tabIndex=0;splitter.setAttribute('aria-label','调整工作区与聊天宽度');splitter.setAttribute('aria-orientation','vertical');splitter.setAttribute('aria-controls','chat');splitter.innerHTML='<span></span>';$('.workbench').after(splitter);
 function maxWidth(){return Math.max(280,innerWidth-parseFloat(getComputedStyle(app).getPropertyValue('--rail-width'))-(parseFloat(getComputedStyle(app).getPropertyValue('--window-rail-width'))||0));}
 function layout(){
  const rail=parseFloat(getComputedStyle(app).getPropertyValue('--rail-width'))||56,available=innerWidth-rail-(parseFloat(getComputedStyle(app).getPropertyValue('--window-rail-width'))||0);
  const body=$('.workspace-body'),style=getComputedStyle(body),projects=app.classList.contains('projects-hidden')?0:$('#projects').getBoundingClientRect().width;
  const documentMin=Math.max(680,layoutTools.scrollWidth+180),minimum=projects+parseFloat(style.paddingLeft)+parseFloat(style.paddingRight)+(projects?parseFloat(style.columnGap)||0:0)+documentMin;
  const visible=!app.classList.contains('chat-hidden'),overlay=visible&&!app.classList.contains('workbench-hidden')&&available-width-8<minimum;
  app.dataset.overlay=String(overlay);app.dataset.drawer=String(overlay);app.style.setProperty('--workbench-min-width',minimum+'px');app.style.setProperty('--document-min-width',documentMin+'px');app.style.setProperty('--chat-reserve',Math.max(0,overlay?available-minimum:Math.min(width,maxWidth()))+'px');app.style.setProperty('--ai-size',Math.min(width,maxWidth())+'px');
  splitter.tabIndex=visible?0:-1;splitter.setAttribute('aria-valuemin','280');splitter.setAttribute('aria-valuemax',String(maxWidth()));splitter.setAttribute('aria-valuenow',String(Math.min(width,maxWidth())));
  $('#chat').inert=!visible;$('#chat-toggle').setAttribute('aria-expanded',String(visible));$('#chat-toggle').setAttribute('aria-label',visible?'隐藏聊天':'显示聊天');$('#chat-toggle').dataset.icon=visible?'panel-right-close':'panel-right-open';icons($('#chat-toggle').parentElement);
 }

 function finishDrag(cancel=false){if(!drag)return;const previous=drag;if(cancel)width=previous.width;drag=null;app.classList.remove('resizing');if(splitter.hasPointerCapture(previous.id))splitter.releasePointerCapture(previous.id);layout();}
 splitter.onpointerdown=e=>{if(e.button)return;e.preventDefault();drag={id:e.pointerId,x:e.clientX,width};splitter.setPointerCapture(e.pointerId);app.classList.add('resizing');};
 splitter.onpointermove=e=>{if(drag){width=Math.max(280,Math.min(maxWidth(),drag.width+drag.x-e.clientX));layout();}};splitter.onpointerup=()=>finishDrag();splitter.onpointercancel=()=>finishDrag(true);splitter.onlostpointercapture=()=>finishDrag();splitter.ondblclick=()=>{width=320;layout();};
 splitter.onkeydown=e=>{if(e.key==='Home'){e.preventDefault();width=320;layout();}if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();width=Math.max(280,Math.min(maxWidth(),width+(e.key==='ArrowLeft'?1:-1)*(e.shiftKey?40:10)));layout();}};
 $('#chat-toggle').onclick=()=>{app.classList.toggle('chat-hidden');layout();};$('#mobile-chat-close').onclick=()=>{app.classList.add('chat-hidden');layout();};
 function showChat(){app.classList.remove('chat-hidden');if(app.dataset.drawer==='true')app.classList.add('mobile-chat-open');layout();}
 function toggleProjects(){app.classList.toggle('projects-hidden');projectToggle.setAttribute('aria-pressed',String(!app.classList.contains('projects-hidden')));layout();}
 projectToggle.onclick=toggleProjects;$('#mobile-projects').onclick=()=>$('#projects').classList.toggle('mobile-open');$('#project-hide').onclick=()=>$('#projects').classList.remove('mobile-open');
 $('#outline-toggle').onclick=()=>{const root=$('.reading-layout');root.classList.toggle('outline-collapsed');root.classList.toggle('outline-visible',!root.classList.contains('outline-collapsed'));$('#outline-toggle').setAttribute('aria-expanded',String(!root.classList.contains('outline-collapsed')));};
 $('#menu-toggle').onclick=()=>{const wide=app.classList.toggle('menu-wide');$('#menu-toggle').setAttribute('aria-expanded',String(wide));layout();};
 const clamp=value=>Math.max(.7,Math.min(1.8,Math.round(value*100)/100));
 function zoom(){ $('#reader-content').style.zoom=documentZoom;$('#chat-content').style.zoom=chatZoom;$('#nav-content').style.zoom=navZoom;$('#zoom-reset').textContent=Math.round(documentZoom*100)+'%';chatZoomButton.textContent=Math.round(chatZoom*100)+'%';navZoomButton.textContent=Math.round(navZoom*100)+'%';}
 $('#zoom-in').onclick=()=>{documentZoom=clamp(documentZoom+.05);zoom();};$('#zoom-out').onclick=()=>{documentZoom=clamp(documentZoom-.05);zoom();};$('#zoom-reset').onclick=()=>{documentZoom=1;zoom();};chatZoomButton.onclick=()=>{chatZoom=1;zoom();};navZoomButton.onclick=()=>{navZoom=1;zoom();};
 document.addEventListener('wheel',e=>{if(!e.ctrlKey)return;e.preventDefault();if(!e.deltaY)return;const step=e.deltaY<0?.05:-.05;if($('#document').contains(e.target))documentZoom=clamp(documentZoom+step);else if($('#chat-content').contains(e.target))chatZoom=clamp(chatZoom+step);else if($('#outline').contains(e.target))navZoom=clamp(navZoom+step);zoom();},{passive:false});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')finishDrag(true);if(e.ctrlKey&&!e.altKey&&!e.metaKey&&e.key.toLowerCase()==='b'&&!e.composedPath().some(n=>n instanceof Element&&(n.matches('input,textarea,select')||n.isContentEditable))){e.preventDefault();toggleProjects();}});
 $('#theme').onclick=()=>{document.documentElement.dataset.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';saveAppearance();};$('#motion').onclick=()=>{app.classList.toggle('motion-off');$('#motion').setAttribute('aria-pressed',String(!app.classList.contains('motion-off')));saveAppearance();};
 function saveAppearance(){localStorage.setItem('asstudy-v2-appearance',JSON.stringify({theme:document.documentElement.dataset.theme,motion:!app.classList.contains('motion-off')}));}
 try{const saved=JSON.parse(localStorage.getItem('asstudy-v2-appearance')||'null');if(['light','dark'].includes(saved?.theme))document.documentElement.dataset.theme=saved.theme;if(saved?.motion===false)app.classList.add('motion-off');}catch{}
 function closeAccount(){$('#account-menu').hidden=true;$('#account').setAttribute('aria-expanded','false');}
 $('#account').onclick=()=>{const open=$('#account-menu').hidden;$('#account-menu').hidden=!open;$('#account').setAttribute('aria-expanded',String(open));};
 document.addEventListener('pointerdown',e=>{if(!$('#account-menu').contains(e.target)&&!$('#account').contains(e.target))closeAccount();});
 $('#account').onkeydown=e=>{if(e.key==='ArrowDown'){e.preventDefault();$('#account-menu').hidden=false;$('#account-menu [role=menuitem]').focus();}};
 $('#account-menu').onkeydown=e=>{const items=$$('#account-menu [role=menuitem]');if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();let i=items.indexOf(document.activeElement);i=e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowUp'?-1:1)+items.length)%items.length;items[i].focus();}if(e.key==='Escape'||e.key==='Tab')closeAccount();};
 $('#project-search').onclick=()=>{$('#search-row').hidden=!$('#search-row').hidden;if(!$('#search-row').hidden)$('#search-input').focus();};
 $$('[data-tip]').forEach(b=>{b.title=b.dataset.tip;});
 $('#chat-form').onsubmit=e=>e.preventDefault();
 const ui=Object.freeze({openHost:'.document-toolbar > div:first-child',selectionHost:'#selection-actions',messagesHost:'#chat-content',documentLabel:'#tab-name'});window.ASStudyUI=ui;
 window.ASStudyWorkbench=Object.freeze({notify,icons,iconButton,showChat,showDocument:()=>{if(app.classList.contains("workbench-hidden"))setChatOnly(false);app.classList.add("chat-hidden");layout();},closeAccount,palette,getLayout:()=>({width,documentZoom,chatZoom,navZoom})});
 icons();layout();window.addEventListener('resize',layout);
})();

