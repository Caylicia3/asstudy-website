import {mountSpotlightCard} from './spotlight-cards.js';
import {mountTargetCursor} from './target-cursor.js';
import {mountSplashCursor} from './splash-cursor.js';

const fine=matchMedia('(hover:hover) and (pointer:fine)'),reduce=matchMedia('(prefers-reduced-motion:reduce)');
const state={spotlights:[],target:null,splash:null};
let watcher;
function sync(){
 watcher?.disconnect();
 for(const effect of state.spotlights)effect.destroy();state.spotlights=[];
 state.target?.destroy();state.target=null;
 state.splash?.destroy?.();state.splash=null;
 if(!fine.matches||reduce.matches)return;
 state.spotlights=[...document.querySelectorAll('.gf-card')].map(mountSpotlightCard);
 const hero=document.querySelector('.hero');if(hero)state.splash=mountSplashCursor(hero);
 const attachBook=()=>{const column=document.querySelector('.stats-book-column');if(!column)return false;state.target=mountTargetCursor(column);return true};
 if(!attachBook()){watcher=new MutationObserver(()=>{if(attachBook())watcher.disconnect()});watcher.observe(document.querySelector('#book-host'),{childList:true,subtree:true})}
}
fine.addEventListener('change',sync);reduce.addEventListener('change',sync);sync();
window.ASStudyCursorEffects={getState:()=>({enabled:fine.matches&&!reduce.matches,spotlights:state.spotlights.map(e=>e.getState()),target:state.target?.getState(),splash:state.splash?.getState?.()})};
