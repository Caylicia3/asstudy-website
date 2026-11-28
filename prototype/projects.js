(function(){
 'use strict';
 const bridge=window.studyDesktop,host=document.querySelector('.header-actions');if(!host)return;
 const compact=Boolean(window.ASStudyWorkbench);
 const icon=(node,name,label)=>{node.textContent='';const markup=window.LUCIDE_ICONS?.[name]||window.LUCIDE_EXTRA?.[name];if(markup)node.innerHTML=markup;else node.textContent=label;node.title=label;node.setAttribute('aria-label',label);node.classList.add('memory-icon');};
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const btn=(text,id)=>{const b=el('button',text);b.type='button';if(id)b.id=id;return b;};
 const launch=btn('项目与记忆','projects-open');host.prepend(launch);
 const dialog=el('dialog',undefined,'settings-dialog projects-dialog');dialog.id='projects-dialog';
 const head=el('header',undefined,'projects-heading'),title=el('h2','项目与学习记忆'),close=btn('完成','projects-close');head.append(title,close);
 const notice=el('p','', 'projects-notice');notice.id='projects-status';notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');
 const storageButton=btn('存储位置与迁移检查','project-storage'),storageDetails=el('pre',undefined,'projects-muted');storageDetails.hidden=true;
 head.append(storageButton);storageButton.onclick=async()=>{try{const s=await bridge.projectAction('storage');storageDetails.textContent='应用数据位置：'+s.directory+'\n'+(s.migration?.items||[]).map(i=>(i.target||i.source||'配置')+'：'+({copied:'已迁移并校验','preserved-current':'保留当前配置，旧配置仍在',pending:'待重试',skipped:'已跳过',invalid:'格式无效',missing:'无旧配置'}[i.status]||i.status)).join('\n');storageDetails.hidden=!storageDetails.hidden;}catch(e){notice.textContent=e.message;}};
 const layout=el('div',undefined,'projects-layout'),left=el('section',undefined,'projects-sidebar'),right=el('section',undefined,'projects-detail');
 right.append(storageDetails);
 left.append(el('h3','我的项目'));const list=el('div');list.id='projects-list';left.append(list);
 const archived=el('label',undefined,'projects-check'),showArchived=el('input');showArchived.type='checkbox';archived.append(showArchived,' 显示已归档项目');left.append(archived);
 const form=el('form',undefined,'projects-create');form.id='project-create-form';
 const field=(label,id,multi=false)=>{const l=el('label',label),input=el(multi?'textarea':'input');input.id=id;input.maxLength=id==='project-new-name'?120:2000;l.append(input);return {l,input};};
 const name=field('项目名称','project-new-name'),description=field('简介（可选）','project-new-description',true),goal=field('学习目标（可选）','project-new-goal',true),create=el('button','新建项目');create.type='submit';name.input.required=true;form.append(el('h3','新建项目'),name.l,description.l,goal.l,create);left.append(form);
 const currentTitle=el('h3','选择或新建项目'),projectEdit=el('div',undefined,'projects-project-edit'),rename=el('input'),renameButton=btn('保存项目信息'),archiveButton=btn('归档项目'),activate=btn('进入此项目','project-activate');rename.maxLength=120;rename.setAttribute('aria-label','项目名称');projectEdit.append(rename,renameButton,archiveButton,activate);
 const projectMeta=el('details',undefined,'projects-meta'),metaSummary=el('summary','简介与学习目标'),editDescription=field('项目简介','project-description',true),editGoal=field('学习目标','project-goal',true);projectMeta.append(metaSummary,editDescription.l,editGoal.l);
 const filesHead=el('div',undefined,'projects-heading'),filesTitle=el('h3','项目文件'),add=btn('添加文件','project-add-files');filesHead.append(filesTitle,add);const files=el('div');files.id='project-files';
 const memory=el('section',undefined,'projects-memory');memory.append(el('h3','学习记忆'));
 const scopeText=el('p','', 'projects-muted');scopeText.id='memory-scope-status';
 const modeLabel=el('label','记忆范围 '),mode=el('select');mode.id='memory-mode';mode.append(new Option('跨项目记忆','global'),new Option('项目共同记忆','project'),new Option('每个文档独立记忆','document'));modeLabel.append(mode);
 const restoreLabel=el('label',undefined,'projects-check'),restore=el('input');restore.type='checkbox';restore.checked=true;restore.id='memory-restore';restoreLabel.append(restore,' 切回已有模式时恢复归档；取消勾选则重新开始');
 const switchButton=btn('切换记忆模式','memory-switch'),pause=btn('暂停自动整理','memory-pause'),clearScope=btn('清除当前范围记忆','memory-clear'),clearAll=btn('清除全部学习记忆','memory-clear-all'),historyButton=btn('查看变更历史','memory-history-open'),memoryActions=el('div',undefined,'projects-actions');memoryActions.append(switchButton,pause,historyButton,clearScope,clearAll);
 const explain=el('p','切换会隔离旧记忆，新模式首次使用时为空。聊天保留供查看，但不自动传给新模式。自动整理可能产生额外模型用量。','projects-muted');
 const memories=el('div');memories.id='memory-list';const engineStatus=el('p','','projects-muted');
 const historyPanel=el('details',undefined,'projects-memory-history'),historySummary=el('summary','当前范围的记忆变更历史'),historyRows=el('div');historyPanel.id='memory-history';historyPanel.hidden=true;historyPanel.append(historySummary,historyRows);memory.append(modeLabel,restoreLabel,memoryActions,explain,scopeText,engineStatus,memories,historyPanel);
 setInterval(async()=>{if(!dialog.open||!bridge?.memoryAction)return;try{const s=await bridge.memoryAction('status');engineStatus.textContent='自动整理：'+({idle:'等待新对话',pending:'待整理',running:'整理中',completed:'已完成',error:'未更新',cancelled:'已取消',paused:'已暂停'}[s.state]||s.state)+(s.message?' · '+s.message:'')+(s.usage?.input_tokens!==undefined?` · 输入 ${s.usage.input_tokens} / 输出 ${s.usage.output_tokens} tokens`:'');}catch{}},2000);
 const stats=el('p','', 'projects-muted');stats.id='projects-storage';const cleanup=btn('清理未引用资料','project-cleanup');right.append(currentTitle,projectEdit,projectMeta,filesHead,files,memory,stats,cleanup);layout.append(left,right);dialog.append(head,notice,layout);document.body.append(dialog);
 let context=null,selected=null,projects=[],settings=null,busy=false,modelBusy=false,refreshId=0;
 let compactMore,compactContext;
 if(compact){
  dialog.classList.add('memory-dialog');dialog.setAttribute('aria-label','学习记忆');title.textContent='学习记忆';launch.textContent='学习记忆';
  layout.hidden=true;layout.inert=true;
  compactContext=el('span','未选择项目','memory-context');
  const topTools=el('div',undefined,'memory-tools'),more=btn('更多','memory-more');more.setAttribute('aria-expanded','false');
  icon(historyButton,'history','查看记忆历史');icon(pause,'pause','暂停自动整理');icon(more,'ellipsis','更多记忆操作');
  head.append(topTools);topTools.append(historyButton,pause,more);head.prepend(title);head.append(close);
  const scopeRow=el('div',undefined,'memory-scope-row');modeLabel.firstChild.textContent='范围 ';switchButton.textContent='切换';scopeRow.append(modeLabel,switchButton,compactContext);
  const options=el('details',undefined,'memory-options');options.append(el('summary','范围选项'),restoreLabel,explain);restoreLabel.lastChild.textContent=' 切回时恢复已有记忆';explain.textContent='切换后隔离旧范围；自动整理可能消耗模型用量。';
  compactMore=el('div',undefined,'memory-more-menu');compactMore.hidden=true;compactMore.append(clearScope,clearAll,storageButton,storageDetails,stats,cleanup);
  more.onclick=()=>{compactMore.hidden=!compactMore.hidden;more.setAttribute('aria-expanded',String(!compactMore.hidden));};
  document.addEventListener('pointerdown',e=>{if(!compactMore.contains(e.target)&&!more.contains(e.target)){compactMore.hidden=true;more.setAttribute('aria-expanded','false');}});
  memory.firstElementChild.remove();memory.replaceChildren(memories,historyPanel);
  const body=el('div',undefined,'memory-dialog-body');body.append(memory,scopeText,options);
  const footer=el('footer',undefined,'memory-dialog-footer');footer.append(engineStatus,close);
  dialog.append(scopeRow,body,compactMore,footer);notice.before(scopeRow);scopeText.setAttribute('role','status');
 }
 const say=s=>{notice.textContent=s;};
 function controls(){for(const node of dialog.querySelectorAll('button,input,select,textarea'))node.disabled=busy||modelBusy;close.disabled=busy;launch.disabled=modelBusy;for(const n of [projectEdit,projectMeta,filesHead,files])n.hidden=!selected;}
 async function action(fn){if(busy||modelBusy)return;busy=true;document.dispatchEvent(new CustomEvent('study:navigation-busy',{detail:{source:'projects-dialog',busy:true}}));controls();try{await window.ASStudyChatWindows?.saveDraft?.();await fn();}catch(error){say(error.message);}finally{busy=false;document.dispatchEvent(new CustomEvent('study:navigation-busy',{detail:{source:'projects-dialog',busy:false}}));controls();}}
 async function publish(){context=await bridge.projectAction('context');document.dispatchEvent(new CustomEvent('study:project-context',{detail:context}));return context;}
 function renderProjects(){
  list.replaceChildren();for(const p of projects){if(p.archived&&!showArchived.checked)continue;const b=btn(p.name+(p.archived?'（已归档）':''));b.className='projects-item';b.setAttribute('aria-pressed',String(selected?.id===p.id));b.onclick=()=>action(async()=>{selected=p;await refreshDetail();renderProjects();});list.append(b);}
  if(!list.children.length)list.append(el('p','暂无项目，请先创建。','projects-muted'));
 }
 async function refreshDetail(){
  currentTitle.textContent=selected?selected.name:'选择或新建项目';
  if(selected){rename.value=selected.name;editDescription.input.value=selected.description||'';editGoal.input.value=selected.goal||'';archiveButton.textContent=selected.archived?'恢复项目':'归档项目';const rows=await bridge.projectAction('files',{projectId:selected.id});files.replaceChildren();
   for(const f of rows){const row=el('div',undefined,'projects-file'),open=btn(f.name);open.className='projects-file-open';const remove=btn('移除关联');open.onclick=()=>action(async()=>{const info=await bridge.projectAction('openFile',{projectId:selected.id,fileId:f.id});if(!info)return;dialog.close();window.ASStudyPreview?.route('reader');const shown=await window.ASStudyDocuments.openData(info);if(!shown)throw new Error('文件未成功显示，请重试。');await publish();});remove.onclick=()=>action(async()=>{if(!confirm('从此项目移除文件关联？不会删除原文件或其他项目的关联。'))return;await bridge.projectAction('removeFile',{projectId:selected.id,fileId:f.id});await refreshDetail();say('已移除项目关联。');});row.append(open,el('span',f.type||'', 'projects-muted'),remove);files.append(row);}
   if(!rows.length)files.append(el('p','还没有文件，添加后会托管保存，相同内容共享底层存储。','projects-muted'));
  }else files.replaceChildren();
  await refreshMemory();controls();
 }
 async function refreshMemory(){
  historyPanel.hidden=true;historyPanel.open=false;historyRows.replaceChildren();
  settings=await bridge.memoryAction('settings');mode.value=settings.mode;pause.textContent=settings.paused?'恢复自动整理':'暂停自动整理';if(compact)icon(pause,settings.paused?'play':'pause',settings.paused?'恢复自动整理':'暂停自动整理');
  const ctx=await bridge.projectAction('context');context=ctx;
  const labels={global:'跨项目记忆',project:'项目共同记忆',document:'文档独立记忆'};
  if(compact)compactContext.textContent=settings.mode==='global'?'所有项目':projects.find(p=>p.id===ctx?.projectId)?.name||'未选择项目';
  scopeText.textContent=`当前：${labels[settings.mode]||settings.mode}。`+(!ctx?.projectId?'请先进入项目。':settings.mode==='document'&&!ctx.fileId?'请打开当前项目的一份文档后管理文档记忆。':'此处只显示当前活动范围的记忆。')+(selected&&ctx?.projectId!==selected.id?' 浏览中的项目尚未进入；请点击“进入此项目”。':'');
  if(compact)scopeText.textContent=!ctx?.projectId?'先在工作台选择项目。':settings.mode==='document'&&!ctx.fileId?'先打开一份文档。':'';
  memories.replaceChildren();if(!ctx?.projectId||settings.mode==='document'&&!ctx.fileId)return;
  const result=await bridge.memoryAction('list');const rows=Array.isArray(result)?result:result?.items||result?.memories||[];
  if(!rows.length)memories.append(el('p',compact?'暂无记忆':'当前范围暂无学习记忆。后续成功对话会按设置自动整理。','projects-muted'));
  for(const m of rows){const row=el('section',undefined,'projects-memory-row'),body=el('p',m.text),info=el('p',[kindLabel(m.kind),m.state==='stale'?'待复核（不参与回答）':'',`来源 ${m.sources?.length??m.sourceIds?.length??0} 条`,dateLabel(m.updatedAt||m.createdAt||m.updated||m.created)].filter(Boolean).join(' · '),'projects-muted'),edit=btn('编辑'),remove=btn('删除'),area=el('textarea'),save=btn('保存修改'),cancel=btn('取消');area.value=m.text;area.maxLength=4000;area.setAttribute('aria-label','修改学习记忆');const editor=el('div',undefined,'projects-memory-editor');editor.hidden=true;editor.append(area,save,cancel);edit.onclick=()=>{editor.hidden=false;area.focus();};cancel.onclick=()=>{area.value=m.text;editor.hidden=true;};save.onclick=()=>action(async()=>{await bridge.memoryAction('update',{id:m.id,text:area.value});await refreshMemory();say('记忆已修改，后台不会静默覆盖。');});remove.onclick=()=>action(async()=>{if(!confirm('删除这条学习记忆？旧来源不会自动重新生成此条记忆。'))return;await bridge.memoryAction('remove',{id:m.id});await refreshMemory();say('记忆已删除。');});if(compact){icon(edit,'square-dashed-text','编辑记忆');icon(remove,'x','删除记忆');save.textContent='保存';}const buttons=el('div',undefined,'projects-actions');buttons.append(edit,remove);row.append(body,info,buttons,editor);memories.append(row);}
 }
 function kindLabel(kind){return kind==='inference'?'AI 推断':kind==='document_fact'?'文档事实':'用户明确表达';}
 function dateLabel(value){if(!value)return '';const d=new Date(value);return Number.isNaN(d.getTime())?'':d.toLocaleString('zh-CN');}
 async function refreshStats(){const s=await bridge.projectAction('stats');stats.textContent=typeof s?.summary==='string'?s.summary:'资料库占用：'+formatBytes(s?.libraryBytes??s?.bytes??s?.totalBytes??0);}
 async function refresh(){if(!bridge?.projectAction||!bridge?.memoryAction){say('项目与记忆需要新版桌面程序。浏览器预览无法保存本地项目。');return;}const token=++refreshId;projects=await bridge.projectAction('list');if(token!==refreshId)return;context=await bridge.projectAction('context');selected=compact?(projects.find(p=>p.id===context?.projectId)||null):(projects.find(p=>p.id===selected?.id)||projects.find(p=>p.id===context?.projectId)||projects.find(p=>!p.archived)||null);renderProjects();await refreshDetail();await refreshStats();}
 const formatBytes=n=>n>=1048576?(n/1048576).toFixed(1)+' MiB':Math.round(n/1024)+' KiB';
 launch.onclick=()=>{if(compact){memories.replaceChildren(el('p','加载中…','projects-muted'));compactContext.textContent='';scopeText.textContent='';historyPanel.hidden=true;compactMore.hidden=true;}dialog.showModal();action(refresh);};close.onclick=()=>dialog.close();dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});showArchived.onchange=renderProjects;
 form.onsubmit=e=>{e.preventDefault();action(async()=>{selected=await bridge.projectAction('create',{name:name.input.value,description:description.input.value,goal:goal.input.value});await bridge.projectAction('activate',{projectId:selected.id});form.reset();await publish();await refresh();say('项目已创建并进入。');});};
 renameButton.onclick=()=>action(async()=>{await bridge.projectAction('update',{id:selected.id,name:rename.value,description:editDescription.input.value,goal:editGoal.input.value});await refresh();say('项目信息已保存。');});
 archiveButton.onclick=()=>action(async()=>{await bridge.projectAction('update',{id:selected.id,archived:!selected.archived});await refresh();await publish();say('项目状态已更新，文件与记忆保留。');});
 activate.onclick=()=>action(async()=>{await bridge.projectAction('activate',{projectId:selected.id});await publish();await refreshMemory();say('已进入项目。旧对话上下文已隔离。');});
 add.onclick=()=>action(async()=>{const result=await bridge.projectAction('addFiles',{projectId:selected.id});if(result===null||result?.canceled){say('已取消添加文件。');return;}await refreshDetail();say('文件已处理；相同内容不会重复保存。');});
 switchButton.onclick=()=>action(async()=>{if(!confirm('切换后旧模式记忆将归档隔离，旧聊天不自动作为新模式上下文。'+(restore.checked?'已有归档会恢复。':'将为所选模式重新开始。')))return;await bridge.memoryAction('switch',{mode:mode.value,restore:restore.checked});await publish();await refreshMemory();say('记忆范围已切换。');});
 pause.onclick=()=>action(async()=>{await bridge.memoryAction('pause',{paused:!settings.paused});await refreshMemory();say(settings.paused?'自动整理已暂停。':'自动整理已恢复。');});
 clearScope.onclick=()=>action(async()=>{if(!confirm('清除当前范围学习记忆？文件和聊天保留。'))return;await bridge.memoryAction('clear',{all:false});await publish();await refreshMemory();say('当前范围记忆已清除。');});
 clearAll.onclick=()=>action(async()=>{if(!confirm('清除全部模式、全部项目的学习记忆及归档？此操作不会删除文件或聊天。'))return;await bridge.memoryAction('clear',{all:true});await publish();await refreshMemory();say('全部学习记忆已清除。');});
 cleanup.onclick=()=>action(async()=>{if(!confirm('清理资料库中已没有任何项目引用的托管文件？仍被项目或聊天引用的资料会保留，原文件不会删除。'))return;const result=await bridge.projectAction('cleanup');await refreshStats();say('未引用托管资料清理完成。'+(typeof result?.removedBytes==='number'?'释放 '+formatBytes(result.removedBytes)+'。':''));});
 historyButton.onclick=()=>action(async()=>{
  const result=await bridge.memoryAction('history'),rows=Array.isArray(result)?result:result?.items||[];historyRows.replaceChildren();
  if(!rows.length)historyRows.append(el('p','当前范围暂无记忆变更记录。','projects-muted'));
  const names={add:'新增',create:'新增',update:'更新',manual_update:'手动修改',delete:'删除',remove:'删除',clear:'清除',stale:'标记待复核',supersede:'被新记忆替代'};
  for(const entry of rows){const item=el('section',undefined,'projects-memory-row'),before=entry.before;item.append(el('p',(names[entry.action]||'记忆变更')+' · '+dateLabel(entry.createdAt||entry.created),'projects-muted'));
   if(before){item.append(el('p',[kindLabel(before.kind),`来源 ${before.sources?.length??before.sourceIds?.length??0} 条`].join(' · '),'projects-muted'));const details=el('details'),summary=el('summary','查看变更前内容');details.append(summary,el('p',typeof before.text==='string'?before.text:'此记录没有文字快照。','projects-history-text'));item.append(details);}
   historyRows.append(item);
  }
  historyPanel.hidden=false;historyPanel.open=true;
 });
 document.addEventListener('study:model-busy',e=>{modelBusy=e.detail?.busy===true;controls();});
 document.addEventListener('study:revision-busy',e=>{modelBusy=e.detail?.busy===true;controls();});
 document.addEventListener('study:document-opened',()=>{if(bridge?.projectAction)bridge.projectAction('context').then(value=>{context=value;}).catch(()=>{});});
 window.ASStudyProjects=Object.freeze({getContext:()=>context,refresh});
 if(bridge?.projectAction)bridge.projectAction('context').then(value=>{context=value;if(context?.projectId)document.dispatchEvent(new CustomEvent('study:project-context',{detail:context}));}).catch(()=>{});
})();


