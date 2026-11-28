(function(){
 'use strict';
 let parser;
 function mathHTML(value,display){
  if(!window.katex||value.length>12000)return '<code>'+parser.utils.escapeHtml(value)+'</code>';
  return window.katex.renderToString(value,{displayMode:display,throwOnError:false,trust:false,strict:'ignore',maxExpand:1000,maxSize:10,macros:{}});
 }
 function getParser(){
  if(parser)return parser;
  parser=window.markdownit({html:false,breaks:true,linkify:false,typographer:false}).disable('image');
  parser.inline.ruler.before('escape','study_math',(state,silent)=>{
   const start=state.pos,pairs=[['\\(','\\)',false],['\\[','\\]',true],['$$','$$',true]];
   const pair=pairs.find(p=>state.src.startsWith(p[0],start));if(!pair)return false;
   const end=state.src.indexOf(pair[1],start+pair[0].length);if(end<0)return false;
   if(!silent){const token=state.push('study_math','',0);token.content=state.src.slice(start+pair[0].length,end);token.meta={display:pair[2]};}
   state.pos=end+pair[1].length;return true;
  });
  parser.block.ruler.before('fence','study_math_block',(state,startLine,endLine,silent)=>{
   const start=state.bMarks[startLine]+state.tShift[startLine],pairs=[['\\[','\\]'],['$$','$$']];
   const pair=pairs.find(p=>state.src.startsWith(p[0],start));if(!pair)return false;
   const end=state.src.indexOf(pair[1],start+pair[0].length);if(end<0||end>state.eMarks[endLine-1])return false;
   let last=startLine;while(last<endLine-1&&state.eMarks[last]<end+pair[1].length)last++;
   if(state.src.slice(end+pair[1].length,state.eMarks[last]).trim())return false;
   if(silent)return true;
   const token=state.push('study_math_block','',0);token.content=state.src.slice(start+pair[0].length,end);token.block=true;token.map=[startLine,last+1];state.line=last+1;return true;
  });
  parser.renderer.rules.study_math=(tokens,index)=>mathHTML(tokens[index].content,tokens[index].meta.display);
  parser.renderer.rules.study_math_block=(tokens,index)=>mathHTML(tokens[index].content,true)+'\n';
  return parser;
 }
 function render(element,value){
  const source=String(value??'');element.classList.add('rendered-markdown');
  if(!window.markdownit||!window.DOMPurify){element.textContent=source;return;}
  const html=getParser().render(source);
  element.innerHTML=window.DOMPurify.sanitize(html,{USE_PROFILES:{html:true,mathMl:true,svg:true},FORBID_TAGS:['style','iframe','object']});
 }
 window.ASStudyMessages=Object.freeze({render});
})();
