(function () {
  'use strict';
  const MAX_ATTACHMENTS = 4;
  const attachments = [];
  let activeOverlay, review, capturing = false;
  const clone = value => JSON.parse(JSON.stringify(value));
  const getAttachments = () => clone(attachments);
  const nextFrames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const intersects = (a,b) => a.right > b.x && a.left < b.x+b.width && a.bottom > b.y && a.top < b.y+b.height;
  function boundsFromPoints(a,b) {
    const x = Math.max(0, Math.min(innerWidth, Math.min(a.x,b.x)));
    const y = Math.max(0, Math.min(innerHeight, Math.min(a.y,b.y)));
    return { x: Math.floor(x), y: Math.floor(y), width: Math.max(0, Math.ceil(Math.min(innerWidth,Math.max(a.x,b.x))-x)), height: Math.max(0, Math.ceil(Math.min(innerHeight,Math.max(a.y,b.y))-y)) };
  }
  function source() {
    const page = Number(document.getElementById('current-page')?.textContent);
    const readerVisible = Boolean(window.ASStudyDocuments?.getContext()) || (document.getElementById('reader-view') && !document.getElementById('reader-view').hidden);
    const documentName = window.ASStudyDocuments?.getContext()?.name || document.getElementById('current-document-name')?.textContent?.trim() || document.querySelector('.reader-commandbar > span')?.textContent?.trim();
    return { label: readerVisible ? (documentName || '当前学习文档') : '当前学习界面', ...(readerVisible && Number.isInteger(page) && page > 0 ? { page } : {}) };
  }
  function notify(message) {
    const toast = document.getElementById('toast');
    if (toast) { toast.textContent = message; toast.hidden = false; setTimeout(() => { if (toast.textContent === message) toast.hidden = true; }, 5000); }
  }
  function emit() {
    const host = document.getElementById('selection-attachments');
    if (host) {
      host.replaceChildren();
      for (const attachment of attachments) {
        const chip = document.createElement('div'); chip.className = 'study-attachment-chip';
        if (attachment.image) { const image = document.createElement('img'); image.src = attachment.image.dataUrl; image.alt = '已选截图'; chip.append(image); }
        const label = document.createElement('span'); label.textContent = `${attachment.kind === 'text' ? '文字' : '选区'} · ${attachment.mode === 'text' ? attachment.text.length+' 字符' : attachment.image.width+'×'+attachment.image.height}`;
        const button = document.createElement('button'); button.type = 'button'; button.textContent = '移除'; button.setAttribute('aria-label','移除此选区附件'); button.onclick = () => remove(attachment.id);
        chip.append(label,button); host.append(chip);
      }
    }
    document.dispatchEvent(new CustomEvent('study:attachments', { detail: getAttachments() }));
  }
  function remove(id) { const index = attachments.findIndex(item => item.id === id); if (index >= 0) { attachments.splice(index,1); emit(); } }
  function clear() { attachments.length = 0; emit(); }
  function visible(element) {
    if (!element || element.closest('.study-region-overlay,.study-selection-review,.selection-label,dialog,input,textarea,select,option,[contenteditable="true"],script,style,svg defs,#mountain-material,[aria-hidden="true"]')) return false;
    for (let node = element; node && node !== document.documentElement; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility !== 'visible' || Number(style.opacity) === 0 || node.hidden) return false;
    }
    return true;
  }
  function unclipped(rect,element,selection) {
    let left = Math.max(rect.left,0,selection.x), top = Math.max(rect.top,0,selection.y);
    let right = Math.min(rect.right,innerWidth,selection.x+selection.width), bottom = Math.min(rect.bottom,innerHeight,selection.y+selection.height);
    for (let node = element; node && node !== document.body; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (/(hidden|clip|auto|scroll)/.test(style.overflowX)) { const r=node.getBoundingClientRect(); left=Math.max(left,r.left);right=Math.min(right,r.right); }
      if (/(hidden|clip|auto|scroll)/.test(style.overflowY)) { const r=node.getBoundingClientRect();top=Math.max(top,r.top);bottom=Math.min(bottom,r.bottom); }
    }
    return right-left > .5 && bottom-top > .5;
  }
  function extract(bounds) {
    const walker = document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    const lines=[];
    let node, scanned=0;
    while ((node=walker.nextNode())) {
      if (++scanned > 30000) break;
      if (!node.textContent.trim() || !visible(node.parentElement)) continue;
      const range=document.createRange(); range.selectNodeContents(node);
      if (!Array.from(range.getClientRects()).some(rect => intersects(rect,bounds) && unclipped(rect,node.parentElement,bounds))) continue;
      let selected='';
      for (let i=0;i<node.length && selected.length<30000;i++) {
        range.setStart(node,i);range.setEnd(node,i+1);
        if (Array.from(range.getClientRects()).some(rect => intersects(rect,bounds) && unclipped(rect,node.parentElement,bounds))) selected+=node.textContent[i];
      }
      if(selected.trim()) lines.push(selected.trim());
      if(lines.join('').length>30000) break;
    }
    const hasVisual = Array.from(document.querySelectorAll('img,svg,canvas,video,.formula,math,mjx-container')).some(el => visible(el) && !el.closest('#mountain-material,.hero-orbit,defs') && el.getBoundingClientRect().width>25 && el.getBoundingClientRect().height>20 && intersects(el.getBoundingClientRect(),bounds) && unclipped(el.getBoundingClientRect(),el,bounds));
    return { text:lines.join('\n').slice(0,30000), hasVisual };
  }
  async function resizedImage(image,maxSide) {
    const element = new Image(); element.src=image.dataUrl; await element.decode();
    const scale=Math.min(1,maxSide/Math.max(element.naturalWidth,element.naturalHeight));
    const width=Math.max(1,Math.round(element.naturalWidth*scale)),height=Math.max(1,Math.round(element.naturalHeight*scale));
    if(scale===1)return {dataUrl:image.dataUrl,width,height};
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    canvas.getContext('2d').drawImage(element,0,0,width,height);
    return {dataUrl:canvas.toDataURL('image/png'),width,height};
  }
  async function openReview(candidate) {
    review?.remove();
    const dialog=document.createElement('dialog');dialog.className='study-selection-review';review=dialog;
    const heading=document.createElement('h2');heading.textContent='检查选区，选择发送内容';
    const intro=document.createElement('p');intro.textContent='确认只会添加附件，不会发送给 AI。你可以修改提取的文字，再手动发送问题。';
    dialog.append(heading,intro);
    if(candidate.image){const image=document.createElement('img');image.className='selection-preview';image.src=candidate.image.dataUrl;image.alt='选区截图预览';dialog.append(image);}
    const label=document.createElement('label');label.textContent='提取到的文字（可编辑）';
    const textarea=document.createElement('textarea');textarea.value=candidate.text;label.append(textarea);dialog.append(label);
    const modeLabel=document.createElement('label');modeLabel.textContent='附件内容';const select=document.createElement('select');
    for(const [value,text] of [['text','只发送文字'],['economy','节省图片 · 最长边 1024px'],['clear','清晰图片 · 最长边 2048px'],['hybrid','文字 + 清晰图片']]){const option=new Option(text,value);option.disabled=value!=='text'&&!candidate.image;select.add(option);}
    const recommended=candidate.image?(candidate.hasVisual?(candidate.text?'hybrid':'economy'):(candidate.text?'text':'economy')):'text';select.value=recommended;
    modeLabel.append(select);dialog.append(modeLabel);
    const summary=document.createElement('div');summary.className='selection-summary';const warning=document.createElement('div');warning.className='selection-warning';warning.setAttribute('role','status');dialog.append(summary,warning);
    const actions=document.createElement('div');actions.className='study-selection-actions';const cancel=document.createElement('button');cancel.type='button';cancel.textContent='取消';const confirm=document.createElement('button');confirm.type='button';confirm.className='selection-confirm';confirm.textContent='添加附件';actions.append(cancel,confirm);dialog.append(actions);
    const update=()=>{select.options[0].disabled=!textarea.value.trim();let plan;try{plan=ASStudyPayload.planSelection({text:textarea.value,hasVisual:candidate.hasVisual},select.value);confirm.disabled=false;}catch{confirm.disabled=true;}summary.textContent=`${textarea.value.length} 字符${candidate.image?' · 原截图 '+candidate.image.width+'×'+candidate.image.height+' 像素':''} · 图片成本还取决于模型和细节等级，不代表精确 token 数。`;warning.textContent=!candidate.image?'浏览器预览无法截取界面图片；桌面版可使用图片模式。':plan?.warning||'';};
    textarea.addEventListener('input',update);select.addEventListener('change',update);
    const close=()=>{dialog.close();dialog.remove();if(review===dialog)review=null;};cancel.onclick=close;dialog.addEventListener('cancel',()=>{dialog.remove();if(review===dialog)review=null;});
    confirm.onclick=async()=>{
      if(attachments.length>=MAX_ATTACHMENTS){notify('最多添加 4 个附件，请先移除一个。');return;}
      let plan;try{plan=ASStudyPayload.planSelection({text:textarea.value,hasVisual:candidate.hasVisual},select.value);}catch(error){warning.textContent=error.message;return;}
      confirm.disabled=true;
      try{const result={id:crypto.randomUUID(),kind:candidate.kind,text:plan.includeText?textarea.value.trim():'',bounds:clone(candidate.bounds),mode:plan.mode,source:clone(candidate.source)};
        if(plan.includeImage){if(!candidate.image)throw new Error('当前没有截图，请重新框选。');result.image={...await resizedImage(candidate.image,plan.maxSide),detail:plan.detail};}
        if (!dialog.isConnected || !dialog.open) return;
        if (attachments.length >= MAX_ATTACHMENTS) { warning.textContent='附件数量已达上限，请取消并移除已有附件。';confirm.disabled=false;return; }
        attachments.push(result);emit();close();notify('附件已添加，尚未发送给 AI。');
      }catch{warning.textContent='处理图片失败，请尝试文字模式或重新框选。';confirm.disabled=false;}
    };
    document.body.append(dialog);update();dialog.showModal();
  }
  async function capture(bounds) {
    capturing=true;
    const extracted=extract(bounds),candidate={...extracted,bounds,kind:'region',source:source()};
    try{await nextFrames();if(window.studyDesktop?.captureRegion){const image=await window.studyDesktop.captureRegion(bounds,{preset:'clear'});if(image?.dataUrl)candidate.image=image;else notify('截图未返回有效图片，当前仅可检查文字。');}await openReview(candidate);}
    catch{notify('界面截图失败；你仍可检查提取到的文字。');await openReview(candidate);}finally{capturing=false;}
  }
  function cancelOverlay(){activeOverlay?.remove();activeOverlay=null;document.removeEventListener('keydown',escapeOverlay,true);}
  function escapeOverlay(event){if(event.key==='Escape'&&activeOverlay){event.preventDefault();event.stopPropagation();cancelOverlay();}}
  function start(){
    if(capturing||activeOverlay)return;
    if(attachments.length>=MAX_ATTACHMENTS){notify('最多添加 4 个附件，请先移除一个。');return;}
    const overlay=document.createElement('div');overlay.className='study-region-overlay';activeOverlay=overlay;
    const hint=document.createElement('div');hint.className='study-region-instruction';hint.textContent='拖动框选界面中的任意区域 · Esc 取消';const box=document.createElement('div');box.className='study-region-box';box.hidden=true;overlay.append(hint,box);document.body.append(overlay);document.addEventListener('keydown',escapeOverlay,true);
    let begin,pointer;
    overlay.addEventListener('pointerdown',event=>{if(event.button!==0||begin)return;event.preventDefault();pointer=event.pointerId;begin={x:event.clientX,y:event.clientY};overlay.setPointerCapture(pointer);box.hidden=false;});
    overlay.addEventListener('pointermove',event=>{if(!begin||event.pointerId!==pointer)return;const rect=boundsFromPoints(begin,{x:event.clientX,y:event.clientY});Object.assign(box.style,{left:rect.x+'px',top:rect.y+'px',width:rect.width+'px',height:rect.height+'px'});});
    overlay.addEventListener('pointerup',event=>{if(!begin||event.pointerId!==pointer)return;const rect=boundsFromPoints(begin,{x:event.clientX,y:event.clientY});cancelOverlay();if(rect.width<8||rect.height<8){notify('选区太小，请重新框选至少 8×8 像素的区域。');return;}capture(rect);});
    overlay.addEventListener('pointercancel',cancelOverlay);
  }
  function captureTextSelection(){
    if(attachments.length>=MAX_ATTACHMENTS){notify('最多添加 4 个附件，请先移除一个。');return;}
    const selection=window.getSelection();if(!selection?.rangeCount||selection.isCollapsed){notify('请先在界面中选中文字，再添加文字附件。');return;}
    const range=selection.getRangeAt(0),rect=range.getBoundingClientRect();const bounds=boundsFromPoints({x:rect.left,y:rect.top},{x:rect.right,y:rect.bottom});
    const extracted=extract(bounds);const text=selection.toString().trim();
    if(!text||!visible(range.commonAncestorContainer.nodeType===1?range.commonAncestorContainer:range.commonAncestorContainer.parentElement)){notify('当前文字不可添加，请选择可见的文档正文。');return;}
    openReview({kind:'text',text,hasVisual:extracted.hasVisual,bounds,source:source()});
  }
  document.getElementById('region-select')?.addEventListener('click',start);
  document.getElementById('text-attach')?.addEventListener('pointerdown',event=>event.preventDefault());
  document.getElementById('text-attach')?.addEventListener('click',captureTextSelection);
  function captureTextSnapshot(value){if(!value||typeof value.text!=='string'||!value.text.trim()||value.text.length>100000)return;openReview({kind:'text',text:value.text,hasVisual:false,bounds:value.bounds,source:value.source||source()});}
  globalThis.ASStudySelection=Object.freeze({start,getAttachments,remove,clear,captureTextSelection,captureTextSnapshot});
  emit();
})();
