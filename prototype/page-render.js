import * as pdfjs from '../node_modules/pdfjs-dist/build/pdf.mjs';
pdfjs.GlobalWorkerOptions.workerSrc=new URL('../node_modules/pdfjs-dist/build/pdf.worker.mjs',location.href).href;
let task,key;
window.renderDocumentPage=async function({revisionId,base64,page,x=0,y=0,width=1,height=1}){
 if(key!==revisionId){
  if(task)await task.destroy();
  const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0)),base=new URL('../node_modules/pdfjs-dist/',location.href);
  task=pdfjs.getDocument({data:bytes,cMapUrl:new URL('cmaps/',base).href,cMapPacked:true,standardFontDataUrl:new URL('standard_fonts/',base).href,wasmUrl:new URL('wasm/',base).href,isEvalSupported:false});
  key=revisionId;
 }
 const pdf=await task.promise;if(page>pdf.numPages)throw new Error('页码超出文档范围');
 const source=await pdf.getPage(page),base=source.getViewport({scale:1});
 const scale=Math.min(2,2048/Math.max(base.width*width,base.height*height));
 const viewport=source.getViewport({scale}),canvas=document.createElement('canvas');
 canvas.width=Math.max(1,Math.ceil(viewport.width*width));canvas.height=Math.max(1,Math.ceil(viewport.height*height));
 await source.render({canvasContext:canvas.getContext('2d'),viewport,transform:[1,0,0,1,-viewport.width*x,-viewport.height*y]}).promise;
 return {dataUrl:canvas.toDataURL('image/jpeg',.88),width:canvas.width,height:canvas.height,detail:'high'};
};
