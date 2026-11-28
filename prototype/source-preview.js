(function(){
 'use strict';
 const dependencies=new URL('../node_modules/',document.currentScript.src);
 const bridge=window.studyDesktop;if(!bridge?.getCitationSource)return;
 const dialog=document.createElement('dialog');dialog.className='settings-dialog document-edit-dialog';dialog.id='source-preview-dialog';
 const title=document.createElement('h2');title.textContent='查看引用版本';const note=document.createElement('p');note.textContent='只读查看回答当时的文档版本，当前工作副本保持不变。';
 const text=document.createElement('p');text.style.whiteSpace='pre-wrap';const holder=document.createElement('div');const close=document.createElement('button');close.textContent='关闭';close.type='button';close.onclick=()=>dialog.close();dialog.append(title,note,text,holder,close);document.body.append(dialog);
 let task,sequence=0;
 dialog.addEventListener('close',()=>{sequence++;task?.destroy().catch(()=>{});task=null;holder.replaceChildren();});
 document.addEventListener('study:show-source',async event=>{
  const seq=++sequence;try{
   const source=await bridge.getCitationSource(event.detail);if(seq!==sequence)return;
   text.textContent=source.text||'';holder.replaceChildren();dialog.showModal();
   if(!source.page)return;
   const pdfjs=await import(new URL('pdfjs-dist/build/pdf.mjs',dependencies).href),base=new URL('pdfjs-dist/',dependencies);
   pdfjs.GlobalWorkerOptions.workerSrc=new URL('build/pdf.worker.mjs',base).href;
   task=pdfjs.getDocument({data:new Uint8Array(source.document.data),cMapUrl:new URL('cmaps/',base).href,cMapPacked:true,standardFontDataUrl:new URL('standard_fonts/',base).href,wasmUrl:new URL('wasm/',base).href,isEvalSupported:false});
   const pdf=await task.promise;if(seq!==sequence)return;const page=await pdf.getPage(source.page),view=page.getViewport({scale:1}),viewport=page.getViewport({scale:Math.min(1.6,900/view.width)}),canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);canvas.style.maxWidth='100%';
   await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;if(seq===sequence)holder.append(canvas);
  }catch(error){if(seq===sequence){text.textContent='引用版本暂时无法显示：'+error.message;if(!dialog.open)dialog.showModal();}}
 });
})();
