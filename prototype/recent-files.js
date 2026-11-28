(function () {
  'use strict';
  const outline = document.getElementById('outline');
  const original = outline?.querySelector('.panel-scroll');
  const toolbar = outline?.querySelector('.panel-tools');
  if (!outline || !original || !toolbar) return;
  const bridge = window.studyDesktop;
  const tabs = document.createElement('div'); tabs.className = 'recent-sidebar-tabs'; tabs.setAttribute('role','tablist'); tabs.setAttribute('aria-label','资料导航');
  const directoryTab = document.createElement('button'), recentTab = document.createElement('button');
  directoryTab.id='directory-sidebar-tab';directoryTab.textContent='文档目录';recentTab.id='recent-sidebar-tab';recentTab.textContent='最近文件';
  const pane=document.createElement('div');pane.id='recent-sidebar-pane';pane.className='panel-scroll recent-sidebar-pane';pane.hidden=true;pane.setAttribute('role','tabpanel');pane.setAttribute('aria-labelledby',recentTab.id);
  const body=document.createElement('div');body.id='recent-sidebar-content';pane.append(body);
  const navContent=document.getElementById('nav-content');
  const syncZoom=()=>{body.style.zoom=navContent?.style.zoom||'1';};
  if(navContent)new MutationObserver(syncZoom).observe(navContent,{attributes:true,attributeFilter:['style']});
  syncZoom();
  if(!original.id)original.id='directory-sidebar-pane';
  original.setAttribute('role','tabpanel');original.setAttribute('aria-labelledby',directoryTab.id);
  for(const [tab,id] of [[directoryTab,original.id],[recentTab,pane.id]]){tab.type='button';tab.setAttribute('role','tab');tab.setAttribute('aria-controls',id);tabs.append(tab);}
  toolbar.after(tabs);outline.append(pane);
  let active='directory', refreshVersion=0, busy=false;
  const documentToRecent=new Map(), pendingPages=new Map();
  let pageTimer;
  function notify(message){const toast=document.getElementById('toast');if(toast){toast.textContent=message;toast.hidden=false;setTimeout(()=>{if(toast.textContent===message)toast.hidden=true;},5000);}}
  function select(name){active=name;original.hidden=name!=='directory';pane.hidden=name!=='recent';for(const [tab,value] of [[directoryTab,'directory'],[recentTab,'recent']]){tab.setAttribute('aria-selected',String(name===value));tab.tabIndex=name===value?0:-1;}if(name==='recent')refresh();}
  directoryTab.onclick=()=>select('directory');recentTab.onclick=()=>select('recent');
  tabs.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const name=event.key==='Home'?'directory':event.key==='End'?'recent':active==='directory'?'recent':'directory';select(name);(name==='directory'?directoryTab:recentTab).focus();});
  function empty(text){const p=document.createElement('p');p.className='recent-sidebar-empty';p.textContent=text;body.replaceChildren(p);}
  function formatDate(value){try{return new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(value));}catch{return '时间未知';}}
  async function open(record){
    if(busy||document.getElementById('send')?.disabled)return;
    busy=true;pane.setAttribute('aria-busy','true');
    document.dispatchEvent(new CustomEvent('study:navigation-busy',{detail:{source:'recent-file',busy:true}}));
    try{
      await window.ASStudyChatWindows?.saveDraft?.();const info=await bridge.openRecentDocument(record.id);if(!info)return;
      const context=await window.ASStudyDocuments?.openData(info);
      if(!context)return;
      documentToRecent.set(context.id,record.id);
      const page=Math.min(context.pageCount,Math.max(1,Number(record.page)||1));
      const target=document.querySelector(`.pdf-page[data-page-number="${page}"]`);
      if(target)target.scrollIntoView({block:'start',behavior:'instant'});
      await bridge.updateRecentPage?.(record.id,page);
      select('directory');
    }catch(error){notify('无法重新打开此文件：'+error.message);}
    finally{busy=false;pane.removeAttribute('aria-busy');document.dispatchEvent(new CustomEvent('study:navigation-busy',{detail:{source:'recent-file',busy:false}}));await refresh();}
  }
  async function refresh(){
    const version=++refreshVersion;
    if(!bridge?.listRecentFiles){empty('最近文件保存在桌面版的本机记录中；浏览器预览不保存文件路径。');return;}
    try{
      const records=await bridge.listRecentFiles();if(version!==refreshVersion)return;
      if(!Array.isArray(records))throw new Error('Invalid recent-file response');
      const summary=document.createElement('div');summary.className='recent-sidebar-summary';
      const count=document.createElement('span');count.textContent=`最近 ${records.length} 个文件`;
      const clear=document.createElement('button');clear.type='button';clear.className='recent-sidebar-clear';clear.textContent='清空记录';clear.disabled=!records.length;
      clear.onclick=async()=>{if(!window.confirm('清空最近文件记录？这不会删除原文件。'))return;try{await bridge.clearRecentFiles();documentToRecent.clear();pendingPages.clear();await refresh();}catch{notify('清空记录失败，请稍后重试。');}};
      summary.append(count,clear);const list=document.createElement('ul');list.className='recent-sidebar-list';
      for(const record of records){
        const item=document.createElement('li');item.className='recent-sidebar-item';
        const button=document.createElement('button');button.type='button';button.className='recent-sidebar-open';button.textContent=String(record.name||'未命名文件');button.disabled=Boolean(record.missing);button.onclick=()=>open(record);
        const meta=document.createElement('div');meta.className='recent-sidebar-meta';const description=document.createElement('span');description.textContent=`${record.type||'文件'} · 第 ${record.page||1} 页 · ${formatDate(record.lastOpened)}`;
        const remove=document.createElement('button');remove.type='button';remove.textContent='移除';remove.setAttribute('aria-label',`移除 ${record.name||'此文件'} 的历史记录`);remove.onclick=async()=>{try{await bridge.removeRecentFile(record.id);for(const [id,recent] of documentToRecent)if(recent===record.id)documentToRecent.delete(id);await refresh();}catch{notify('移除记录失败，请稍后重试。');}};
        meta.append(description,remove);item.append(button,meta);
        if(record.missing){const missing=document.createElement('div');missing.className='recent-sidebar-missing';missing.textContent='文件已移动或无法访问，请重新打开。';item.append(missing);}
        list.append(item);
      }
      body.replaceChildren(summary,list);
      if(!records.length){const p=document.createElement('p');p.className='recent-sidebar-empty';p.textContent='成功打开的文件会显示在这里，下次可直接继续学习。';body.append(p);}
    }catch{if(version===refreshVersion)empty('最近文件暂时无法读取，请稍后重试。');}
  }
  async function flushPages(){
    const pending=Array.from(pendingPages);pendingPages.clear();
    for(const [id,page] of pending){const recentId=documentToRecent.get(id);if(!recentId){pendingPages.set(id,page);continue;}try{await bridge?.updateRecentPage?.(recentId,page);}catch{notify('阅读位置暂时未能保存。');}}
    if(active==='recent'&&pending.length)await refresh();
  }
  document.addEventListener('study:document-opened',async event=>{
    const detail=event.detail;if(!detail?.id)return;
    if(!bridge?.documentOpened){await refresh();return;}
    try{const record=await bridge.documentOpened({id:detail.id,pageCount:detail.pageCount});if(record?.id)documentToRecent.set(detail.id,record.id);await flushPages();await refresh();}catch{notify('文件已打开，但最近文件记录暂时未能保存。');}
  });
  document.addEventListener('study:page-changed',event=>{const detail=event.detail;if(!detail?.id||!Number.isInteger(detail.currentPage)||detail.currentPage<1)return;pendingPages.set(detail.id,detail.currentPage);clearTimeout(pageTimer);pageTimer=setTimeout(flushPages,450);});
  window.ASStudyRecentFiles=Object.freeze({refresh,show:()=>select('recent')});
  select('directory');refresh();
})();
