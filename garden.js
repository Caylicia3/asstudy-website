const $=s=>document.querySelector(s),reduced=matchMedia('(prefers-reduced-motion: reduce)'),video=$('#garden-video');
const scene=$('#live-scene'),frame=$('#live-workbench');
function fitFrame(){const scale=scene.clientWidth/1280;frame.style.width='1280px';frame.style.height='800px';frame.style.transform='scale('+scale+')'}
new ResizeObserver(fitFrame).observe(scene);frame.tabIndex=-1;frame.inert=true;

function playVideo(){if(!document.hidden&&!reduced.matches)video.play().catch(()=>{});else video.pause()}video.addEventListener('loadeddata',playVideo);document.addEventListener('visibilitychange',playVideo);reduced.addEventListener('change',playVideo);playVideo();
window.mountGardenFeatures?.($('#features-host'));
async function loadStatistics(){try{const response=await fetch('assets/overview-stats.json');if(!response.ok)throw Error();window.mountGardenBook?.($('#book-host'),await response.json())}catch{window.mountGardenBook?.($('#book-host'),{documents:0,projects:0,notes:null,recent:[],imports:[],projectActivity:[],unavailable:true})}}loadStatistics();
const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');observer.unobserve(e.target)}}),{threshold:.12});document.querySelectorAll('.reveal').forEach(e=>observer.observe(e));
function brandMarkup(){
 const walker=document.createTreeWalker(document.querySelector('.site-shell'),NodeFilter.SHOW_TEXT),nodes=[];
 while(walker.nextNode()){const node=walker.currentNode;if(node.data.includes('ASStudy')&&!node.parentElement.closest('script,style,textarea,.wordmark,.brand-copy,.mini-brand,.book-wordmark,.gf-heading-note'))nodes.push(node)}
 for(const node of nodes){const fragment=document.createDocumentFragment(),parts=node.data.split('ASStudy');parts.forEach((part,index)=>{if(index){const brand=document.createElement('span');brand.className='brand-copy';brand.append(document.createTextNode('AS'));const study=document.createElement('i');study.textContent='Study';brand.append(study);fragment.append(brand)}fragment.append(document.createTextNode(part))});node.replaceWith(fragment)}
}brandMarkup();
window.ASStudyGarden={getState:()=>({expanded:false,hoverOnly:true})};

