(function () {
  'use strict';
  const LIMIT = 50 * 1024 * 1024;
  const dependencies=new URL('../node_modules/',document.currentScript.src);
  let current = null, operation = 0, libraryPromise, loadingTask, toastTimer;
  const $ = id => document.getElementById(id);
  function notify(message) {
    const toast = $('toast');
    if (!toast) return;
    clearTimeout(toastTimer); toast.textContent = message; toast.hidden = false;
    toastTimer = setTimeout(() => { toast.hidden = true; }, 6500);
  }
  async function library() {
    if (!libraryPromise) libraryPromise = import(new URL('pdfjs-dist/build/pdf.mjs', dependencies).href).then(pdfjs => {
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.mjs', dependencies).href;
      return pdfjs;
    }).catch(error => { libraryPromise = undefined; throw error; });
    return libraryPromise;
  }
  function context() {
    return current ? { id: current.id, revisionId:current.revisionId, name: current.name, type: current.type, pageCount: current.pdf.numPages,
      currentPage: current.page, extractionComplete: current.extractionComplete, hasText: current.texts.some(text => text?.trim()) } : null;
  }
  function setPage(page) {
    if (!current) return;
    current.page = page;
    if ($('current-page')) $('current-page').textContent = page;
    if ($('page-label')) $('page-label').textContent = `第 ${page} 页`;
    document.querySelectorAll('#nav-content [data-pdf-page]').forEach(button => {
      const active = Number(button.dataset.pdfPage) === page;
      button.classList.toggle('current', active);
      if (active) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
    });
    document.dispatchEvent(new CustomEvent('study:page-changed', { detail: context() }));
  }
  function jump(page) {
    if (!current) return;
    const box = current.boxes[page - 1];
    if (box) { box.scrollIntoView({ block: 'start', behavior: 'instant' }); setPage(page); }
  }
  function pageButton(label, page) {
    const button = document.createElement('button'); button.className = 'chapter pdf-outline-link';
    button.dataset.pdfPage = page; button.textContent = label; button.title = `跳到第 ${page} 页`;
    button.addEventListener('click', () => jump(page));
    return button;
  }
  async function outline(doc) {
    const container = $('nav-content'); if (!container) return;
    const heading = document.createElement('p'); heading.className = 'pdf-document-name'; heading.textContent = doc.name;
    container.replaceChildren(heading);
    let headings;
    try { headings = await doc.pdf.getOutline(); } catch { headings = null; }
    if (current !== doc) return;
    let count = 0;doc.outline=[];
    async function add(items, depth = 0) {
      for (const item of items || []) {
        if (count >= 500 || depth > 8 || current !== doc) break;
        try {
          const dest = typeof item.dest === 'string' ? await doc.pdf.getDestination(item.dest) : item.dest;
          if (dest?.[0] !== undefined) {
            const page = Number.isInteger(dest[0]) ? dest[0] + 1 : (await doc.pdf.getPageIndex(dest[0])) + 1;
            const button = pageButton(String(item.title || `第 ${page} 页`), page);
            doc.outline.push({title:String(item.title||`第 ${page} 页`),page,level:depth});
            button.style.paddingInlineStart = `${9 + depth * 12}px`; container.append(button); count++;
          }
        } catch { /* A malformed bookmark must not prevent reading pages. */ }
        await add(item.items, depth + 1);
      }
    }
    await add(headings);
    if (current !== doc) return;
    if (!count) {
      const note = document.createElement('p'); note.className = 'pdf-outline-note'; note.textContent = '未提供书签 · 按页浏览'; container.append(note);
      for (let page = 1; page <= doc.pdf.numPages; page++) container.append(pageButton(`第 ${page} 页`, page));
    }
    setPage(doc.page);
  }
  async function renderPage(doc, index) {
    const box = doc.boxes[index];
    if (current !== doc || !box || doc.rendering.has(index)) return;
    const width = Math.max(240, Math.min(1000, $('reader-content').clientWidth || 700));
    if (doc.widths[index] === Math.round(width)) return;
    doc.rendering.add(index);
    try {
      const pdfjs = await library(), page = await doc.pdf.getPage(index + 1);
      if (current !== doc) return;
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: width / base.width });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const canvas = document.createElement('canvas'); canvas.className = 'pdf-page-canvas';
      canvas.width = Math.ceil(viewport.width * dpr); canvas.height = Math.ceil(viewport.height * dpr);
      canvas.style.width = `${viewport.width}px`; canvas.style.height = `${viewport.height}px`;
      canvas.dataset.pageNumber = index + 1; canvas.dataset.documentId = doc.id;
      canvas.setAttribute('aria-label', `第 ${index + 1} 页原版内容`);
      const surface = document.createElement('div'); surface.className = 'pdf-page-surface';
      surface.style.width = `${viewport.width}px`; surface.style.height = `${viewport.height}px`;
      surface.style.setProperty('--scale-factor', viewport.scale);
      surface.style.setProperty('--total-scale-factor', viewport.scale);
      surface.append(canvas);
      const render = page.render({ canvasContext: canvas.getContext('2d'), viewport, transform: dpr === 1 ? null : [dpr, 0, 0, dpr, 0, 0] });
      doc.tasks.add(render);
      await render.promise; doc.tasks.delete(render);
      if (current !== doc) return;
      const textContent = await page.getTextContent();
      const layer = document.createElement('div'); layer.className = 'textLayer';
      layer.dataset.pageNumber = index + 1; layer.dataset.documentId = doc.id;
      surface.append(layer);
      const textLayer = new pdfjs.TextLayer({ textContentSource: textContent, container: layer, viewport });
      await textLayer.render();
      if (current !== doc) return;
      const label = document.createElement('div'); label.className = 'pdf-page-label'; label.textContent = `${doc.name} · 第 ${index + 1} / ${doc.pdf.numPages} 页`;
      box.replaceChildren(label, surface);
      doc.widths[index] = Math.round(width);
    } catch (error) {
      if (current === doc && error.name !== 'RenderingCancelledException') {
        const message = document.createElement('p'); message.className = 'pdf-page-error'; message.textContent = `第 ${index + 1} 页暂时无法绘制，请重新打开文件。`; box?.replaceChildren(message);
      }
    } finally { doc.rendering.delete(index); }
  }
  async function extract(doc) {
    for (let page = 1; page <= doc.pdf.numPages; page++) {
      if (current !== doc) return;
      const source = await doc.pdf.getPage(page), content = await source.getTextContent();
      doc.texts[page - 1] = content.items.map(item => typeof item.str === 'string' ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('').trim();
      const viewport=source.getViewport({scale:1});
      const lines=[];let line=null;
      for(const item of content.items){
        if(typeof item.str!=='string'||!item.str.trim())continue;
        const tx=pdfjsTransform(item.transform,viewport.transform),h=Math.abs(item.height)||Math.abs(item.transform[3])||12;
        if(!line||Math.abs(line.y-tx[5])>h*.55||item.transform[4]<line.lastX-4){line={text:'',x:tx[4],y:tx[5],lastX:tx[4],width:0,height:h};lines.push(line);}
        line.text+=(line.text?' ':'')+item.str;line.width=Math.max(line.width,tx[4]+item.width-line.x);line.lastX=tx[4];
        if(item.hasEOL)line=null;
      }
      doc.pageBlocks[page-1]=lines.map(l=>({type:'line',text:l.text,bounds:{x:l.x/viewport.width,y:Math.max(0,l.y-l.height)/viewport.height,width:l.width/viewport.width,height:l.height/viewport.height}}));
    }
    if(current!==doc)return;
    if(doc.revisionId&&window.studyDesktop?.registerDocumentIndex){
      await window.studyDesktop.registerDocumentIndex({id:doc.id,revisionId:doc.revisionId,pages:doc.texts.map((text,i)=>({page:i+1,text,blocks:doc.pageBlocks[i]})),outline:doc.outline||[]});
    }
    doc.extractionComplete = true;
    if (!doc.texts.some(text => text.trim())) notify('此 PDF 未提取到文字，可能为扫描件；目前可查看页面，尚未接入 OCR。');
    document.dispatchEvent(new CustomEvent('study:document-text-ready', { detail: context() }));
  }
  function pdfjsTransform(a,b){return [0,0,0,0,b[0]*a[4]+b[2]*a[5]+b[4],b[1]*a[4]+b[3]*a[5]+b[5]];}
  async function openData(info) {
    if (!info) return null;
    if (info.type && info.type !== 'PDF' && !(info.renderedType==='PDF'&&['PPT','PPTX','DOCX'].includes(info.type))) { notify('当前支持 PDF、PPT、PPTX 和 DOCX 预览。'); return null; }
    let bytes;
    try { bytes = info.data instanceof Uint8Array ? info.data.slice() : new Uint8Array(info.data); } catch { notify('文件数据无效，请重新选择 PDF。'); return null; }
    if (!bytes.length || bytes.length > LIMIT || Number(info.size) > LIMIT) { notify('请选择非空且不超过 50 MB 的 PDF。'); return null; }
    const token = ++operation;
    try {
      if (loadingTask) { await loadingTask.destroy().catch(() => {}); loadingTask = null; }
      const pdfjs = await library();
      if (token !== operation) return null;
      const base = new URL('pdfjs-dist/', dependencies);
      const task = pdfjs.getDocument({ data: bytes, cMapUrl: new URL('cmaps/', base).href, cMapPacked: true,
        standardFontDataUrl: new URL('standard_fonts/', base).href, wasmUrl: new URL('wasm/', base).href, isEvalSupported: false });
      loadingTask = task;
      const pdf = await task.promise;
      if (token !== operation) { await task.destroy(); return null; }
      loadingTask = null;
      if (current) { current.observer?.disconnect(); current.resizeObserver?.disconnect(); $('document').removeEventListener('scroll', current.onScroll); current.tasks.forEach(t => t.cancel()); await current.loadingTask.destroy(); }
      if (token !== operation) { await task.destroy(); return null; }
      const doc = current = { id: String(info.id || crypto.randomUUID()),revisionId:info.revisionId, name: String(info.name || '未命名.pdf'), type:info.type||'PDF', loadingTask: task, pdf, page: 1,
        texts: [],pageBlocks:[], boxes: [], widths: [], rendering: new Set(), tasks: new Set(), extractionComplete: false };
      const content = $('reader-content'); content.classList.add('pdf-document'); content.dataset.documentId = doc.id;
      content.replaceChildren();
      for (let page = 1; page <= pdf.numPages; page++) {
        const box = document.createElement('section'); box.className = 'pdf-page'; box.dataset.pageNumber = page; box.dataset.documentId = doc.id;
        box.style.minHeight = '320px'; box.textContent = `第 ${page} 页 · 等待显示`; content.append(box); doc.boxes.push(box);
      }
      const counter = document.querySelector('.page-count');
      if (counter) { const label = document.createElement('b'); label.id = 'current-page'; label.textContent = '1'; counter.replaceChildren(label, document.createTextNode(` / ${pdf.numPages}`)); }
      doc.observer = new IntersectionObserver(entries => {
        if (current !== doc) return;
        for (const entry of entries) if (entry.isIntersecting) renderPage(doc, Number(entry.target.dataset.pageNumber) - 1);
      }, { root: $('document'), rootMargin: '400px 0px', threshold: 0 });
      doc.boxes.forEach(box => doc.observer.observe(box));
      let scrollFrame;
      doc.onScroll = () => { cancelAnimationFrame(scrollFrame); scrollFrame = requestAnimationFrame(() => {
        if (current !== doc) return;
        const view = $('document').getBoundingClientRect();
        const visible = doc.boxes.find(box => box.getBoundingClientRect().bottom > view.top + 60);
        if (visible && Number(visible.dataset.pageNumber) !== doc.page) setPage(Number(visible.dataset.pageNumber));
      }); };
      $('document').addEventListener('scroll', doc.onScroll, { passive: true });
      let resizeTimer;
      doc.resizeObserver = new ResizeObserver(() => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (current !== doc) return; doc.boxes.forEach((box, i) => { const r = box.getBoundingClientRect(), view = $('document').getBoundingClientRect(); if (r.bottom > view.top - 400 && r.top < view.bottom + 400) renderPage(doc, i); }); }, 120); });
      doc.resizeObserver.observe(content);
      doc.extraction = extract(doc).catch(() => { doc.extractionError = true; if (current === doc) notify('部分页面文字提取失败，页面预览仍可使用；请勿将此文件当作已完整读取。'); });
      outline(doc).catch(() => {});
      $('document').scrollTop = 0;
      document.dispatchEvent(new CustomEvent(info.revisionUpdate?'study:revision-updated':'study:document-opened', { detail: { id: doc.id,revisionId:doc.revisionId, name: doc.name, type: doc.type, pageCount: pdf.numPages } }));
      await renderPage(doc, 0);
      if(info.page>1)jump(Math.min(pdf.numPages,info.page));
      return context();
    } catch (error) {
      if (token !== operation) return null;
      console.warn('ASStudy PDF open error:', error.name, error.message);
      const message=error.name==='PasswordException'?'此 PDF 需要密码，当前版本暂不支持密码文件。':error.name==='InvalidPDFException'?'PDF 格式无法解析，请检查文件是否完整。':error.name==='MissingPDFException'?'文件数据不可读取，请重新选择文件。':'文档加载遇到问题，请重新打开；若重复出现，请提供文件名与操作步骤。';
      notify(message);
      // The backend may have opened the association before PDF.js rejected its preview.
      // Never leave old visual material attached to that new project/file context.
      if(window.ASStudyUI&&info.id&&window.studyDesktop?.projectAction){
        try{const next=await window.studyDesktop.projectAction('context');if(token!==operation)return null;
          if(next.documentId!==current?.id&&await close())document.dispatchEvent(new CustomEvent('study:project-context',{detail:next}));
        }catch{if(token===operation&&await close())document.dispatchEvent(new CustomEvent('study:project-context',{detail:{chat:[]}}));}
      }
      return null;
    }
  }
  async function open() {
    if (window.studyDesktop?.openDocument) {
      if(open.busy)return null;
      open.busy=true;const button=$('open-document');if(button){button.disabled=true;button.textContent='正在打开…';}
      document.dispatchEvent(new CustomEvent('study:navigation-busy',{detail:{source:'open-document',busy:true}}));
      try { await window.ASStudyChatWindows?.saveDraft?.();return await openData(await window.studyDesktop.openDocument()); } catch(error) { notify('打开文件失败：'+error.message); return null; }
      finally{open.busy=false;if(button){button.disabled=false;button.textContent='打开文件';}document.dispatchEvent(new CustomEvent('study:navigation-busy',{detail:{source:'open-document',busy:false}}));}
    }
    const input = document.createElement('input'); input.type = 'file'; input.accept = '.pdf,application/pdf';
    input.onchange = async () => { const file = input.files[0]; if (file) await openData({ id: crypto.randomUUID(), name: file.name, type: 'PDF', size: file.size, data: new Uint8Array(await file.arrayBuffer()) }); };
    input.click(); return null;
  }
  async function readPages(start, end = start) {
    const doc = current; if (!doc) return [];
    await doc.extraction;
    if (current !== doc) throw new Error('当前文档已切换，请重新提问。');
    if (doc.extractionError) throw new Error('文档文字未完整提取，请重新打开文件。');
    const first = Math.max(1, Math.floor(Number(start) || 1)), last = Math.min(doc.pdf.numPages, Math.floor(Number(end) || first));
    return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => ({ page: first + i, text: doc.texts[first + i - 1] || '' }));
  }
  async function jumpToSource(source){
    if(!current||current.id!==source.documentId||source.revisionId&&source.revisionId!==current.revisionId){document.dispatchEvent(new CustomEvent('study:show-source',{detail:source}));return;}
    let page=source.page,bounds;
    const supplied=source.bounds;if(supplied&&['x','y','width','height'].every(k=>Number.isFinite(supplied[k]))&&supplied.x>=0&&supplied.y>=0&&supplied.width>0&&supplied.height>0&&supplied.x+supplied.width<=1.01&&supplied.y+supplied.height<=1.01)bounds=supplied;
    if(source.objectId&&window.studyDesktop){const state=await window.studyDesktop.getDocumentState(current.id),b=state.blocks.find(b=>b.id===source.objectId);page=b?.page;bounds=b?.bounds;
      if(!page&&b){for(let i=0;i<current.texts.length;i++)if(current.texts[i].replace(/\s/g,'').includes(b.text.replace(/\s/g,''))){page=i+1;break;}}}
    if(!page)return notify('已定位原生对象，但无法可靠对应预览页。可在“AI 修改”的对象列表核对原文。');
    jump(page);await renderPage(current,page-1);
    const box=current.boxes[page-1];box.classList.add('source-highlight');setTimeout(()=>box.classList.remove('source-highlight'),2200);
    if(bounds){const surface=box.querySelector('.pdf-page-surface'),mark=document.createElement('div');mark.className='source-region-highlight';Object.assign(mark.style,{position:'absolute',left:bounds.x*100+'%',top:bounds.y*100+'%',width:bounds.width*100+'%',height:bounds.height*100+'%',pointerEvents:'none',border:'2px solid var(--accent)'});surface?.append(mark);setTimeout(()=>mark.remove(),2200);}
  }
  async function close(){
    const token=++operation,doc=current;current=null;
    if(loadingTask){await loadingTask.destroy().catch(()=>{});loadingTask=null;}
    if(doc){doc.observer?.disconnect();doc.resizeObserver?.disconnect();$('document').removeEventListener('scroll',doc.onScroll);doc.tasks.forEach(task=>task.cancel());await doc.loadingTask.destroy().catch(()=>{});}
    if(token!==operation)return false;
    $('reader-content').replaceChildren();$('nav-content')?.replaceChildren();
    document.dispatchEvent(new Event('study:document-closed'));
    return true;
  }
  window.ASStudyDocuments = Object.freeze({ open, openData, close, getContext: context, readPages,jump:page=>jump(page),jumpToSource,
    getPageText: async page => (await readPages(page))[0]?.text || '',
    getDocumentText: async () => (await readPages(1, current?.pdf.numPages || 1)).map(row => `[第 ${row.page} 页]\n${row.text}`).join('\n\n') });
  document.addEventListener('click', event => { if (event.target.closest('#open-document')) open(); });
})();
