(function(){
  'use strict';
  const $=id=>document.getElementById(id),bridge=window.studyDesktop;
  const ui=window.ASStudyUI||{};
  const button=(id,text)=>{const b=document.createElement('button');b.id=id;b.type='button';b.textContent=text;return b;};
  const command=document.querySelector('.reader-commandbar');
  const open=button('open-document','打开文件');open.title='PDF / PPT / PPTX / DOCX（Office 文档为本地静态预览）';
  if(ui.openHost)document.querySelector(ui.openHost).append(open);else command.insertBefore(open,command.children[2]);
  const tools=document.querySelector(ui.selectionHost||'.reader .panel-tools');
  const select=button('region-select','框选界面'),text=button('text-attach','添加选中文字');
  const readerSelect=button('reader-region-select','框选界面');
  if(ui.selectionHost)tools.append(readerSelect,text);else tools.firstElementChild.replaceWith(readerSelect,text);
  readerSelect.addEventListener('click',()=>ASStudySelection.start());
  document.querySelector('.header-actions').prepend(select);
  select.addEventListener('click',()=>ASStudySelection.start());
  text.addEventListener('mousedown',event=>event.preventDefault());text.addEventListener('click',()=>ASStudySelection.captureTextSelection());
  const composer=document.querySelector('.composer'),chips=document.createElement('div');chips.id='selection-attachments';composer.prepend(chips);
  const context=document.createElement('label');context.className='document-consent';
  const allow=document.createElement('input');allow.type='checkbox';allow.id='allow-document';context.append(allow,'允许 AI 按需查阅当前文档的其他页');composer.prepend(context);
  const analysisOptions=document.createElement('div');analysisOptions.className='document-analysis-options';
  const scopeLabel=document.createElement('label');scopeLabel.textContent='查阅方式 ';
  const analysisScope=document.createElement('select');analysisScope.id='analysis-scope';analysisScope.append(new Option('按需查阅（默认）','local'),new Option('全文文字检查（分批计费）','full'));scopeLabel.append(analysisScope);
  const budgetLabel=document.createElement('label');budgetLabel.textContent='最多调用 ';const budgetSelect=document.createElement('select');budgetSelect.id='analysis-budget';for(const n of [8,16,32])budgetSelect.append(new Option(n+' 次',String(n)));budgetLabel.append(budgetSelect);budgetLabel.hidden=true;
  analysisScope.onchange=()=>{budgetLabel.hidden=analysisScope.value!=='full';};analysisOptions.append(scopeLabel,budgetLabel);context.after(analysisOptions);
  const connect=button('model-settings','连接模型');document.querySelector('.header-actions').prepend(connect);
  const dialog=document.createElement('dialog');dialog.id='model-dialog';dialog.className='settings-dialog model-dialog';
  dialog.innerHTML='<h2>连接学习助手</h2><p>发送问题和附件需手动确认。连接验证会读取所选服务的模型目录；“测试连接”会发送固定测试文字并消耗少量 API 余额。凭据仅在本次进程内保存。</p><label>服务 <select id="model-provider"><option value="plus">ChatGPT 订阅额度</option><option value="deepseek">DeepSeek API（单独计费）</option></select></label><div id="plus-settings"><button id="plus-login">使用 ChatGPT 登录</button><button id="model-logout">清除 ChatGPT 登录</button></div><div id="deepseek-settings" hidden><label>DeepSeek API Key <input id="deepseek-key" type="password" autocomplete="off" spellcheck="false"></label><div class="deepseek-actions"><button id="deepseek-save">验证并连接此 Key</button><button id="deepseek-clear">清除 DeepSeek Key</button></div><p>Key 仅保存在桌面进程内存，不写入本地存储或日志；清除 DeepSeek 不影响 ChatGPT 登录。</p></div><label>模型 <select id="model-choice"></select></label><p id="model-capability"></p><div id="deepseek-options" hidden><label>思考模式 <select id="deepseek-thinking"><option value="disabled">关闭（默认）</option><option value="enabled">开启</option></select></label><p>开启思考可能增加等待时间和输出用量。模型不支持时不可开启。</p><button id="deepseek-test">测试连接（少量 API 用量）</button></div><p id="model-status" role="status"></p><div class="model-actions"><span>切换服务会开始新的会话上下文，已显示内容保留。</span><button id="model-close">完成</button></div>';
  document.body.append(dialog);
  const newRegistration=button('plus-register-new','连接其他账号 / 重新注册');
  $('plus-settings').append(newRegistration);
  const registrationNote=document.createElement('p');registrationNote.textContent='普通登录会复用本机保存的应用注册编号；清除登录不删除编号。仅更换账号或连接已撤销时重新注册，会新增一条授权记录。登录令牌不落盘。';$('plus-settings').append(registrationNote);
  const loginFallback=document.createElement('section');loginFallback.hidden=true;
  const loginHelp=document.createElement('p');loginHelp.textContent='如果没有看到浏览器窗口，可重新打开；也可复制下方临时授权地址到浏览器。地址仅本次登录有效，不要公开分享。';
  const loginUrl=document.createElement('input');loginUrl.readOnly=true;loginUrl.setAttribute('aria-label','本次授权地址');loginUrl.style.width='100%';
  const reopen=button('plus-reopen','重新打开授权页'),cancelLogin=button('plus-cancel','取消登录');loginFallback.append(loginHelp,loginUrl,reopen,cancelLogin);$('plus-settings').after(loginFallback);
  reopen.onclick=async()=>{try{await bridge.reopenLogin();info('已请求浏览器显示授权页，请检查任务栏。');}catch(e){info(e.message);}};
  cancelLogin.onclick=async()=>{try{await bridge.cancelLogin();}catch(e){info(e.message);}};
  let loginPoll;
  const limits=document.createElement('p');limits.textContent='单次调用输出上限 8192 tokens（含思考）。全文查阅可能分多次调用，按累计用量计费。';$('deepseek-options').append(limits);
  // Keep the existing functional controls and IPC handlers; only organize their presentation.
  const modelIcons={...window.LUCIDE_ICONS,...window.LUCIDE_EXTRA};
  const modelIcon=(node,name,label)=>{node.innerHTML=modelIcons[name]||'';if(!node.innerHTML)node.textContent=label;node.title=label;node.setAttribute('aria-label',label);node.classList.add('model-icon');};
  const modelHead=document.createElement('header');modelHead.className='model-head';
  const modelTitle=document.createElement('h2');modelTitle.textContent='连接助手';
  const modelHelpButton=button('model-help-toggle','连接说明');modelIcon(modelHelpButton,'circle-help','连接说明');modelHelpButton.setAttribute('aria-expanded','false');
  modelHead.append(modelTitle,modelHelpButton);
  const modelLayout=document.createElement('div');modelLayout.className='model-layout';
  const modelNav=document.createElement('nav');modelNav.className='model-services';modelNav.setAttribute('aria-label','模型服务');
  const providerTabs=['plus','deepseek'].map(value=>{const b=button('model-service-'+value,value==='plus'?'ChatGPT':'DeepSeek');b.dataset.provider=value;b.setAttribute('aria-pressed','false');b.onclick=()=>{if($('model-provider').disabled)return;$('model-provider').value=value;$('model-provider').dispatchEvent(new Event('change'));};modelNav.append(b);return b;});
  const modelContent=document.createElement('section');modelContent.className='model-content';
  const providerLabel=$('model-provider').parentElement;providerLabel.hidden=true;
  const modelLabel=$('model-choice').parentElement;
  const modelHelp=document.createElement('details');modelHelp.className='model-help';modelHelp.id='model-help';
  const helpSummary=document.createElement('summary');helpSummary.textContent='连接与用量说明';modelHelp.append(helpSummary);
  modelHelp.append(dialog.querySelector(':scope > p'),registrationNote,$('deepseek-settings').querySelector('p'),$('deepseek-options').querySelector('p'),limits,newRegistration);
  modelHelpButton.onclick=()=>{modelHelp.open=!modelHelp.open;modelHelpButton.setAttribute('aria-expanded',String(modelHelp.open));};
  modelHelp.addEventListener('toggle',()=>modelHelpButton.setAttribute('aria-expanded',String(modelHelp.open)));
  $('deepseek-save').textContent='连接';modelIcon($('deepseek-clear'),'x','清除 DeepSeek 连接');
  $('plus-login').textContent='登录 ChatGPT';modelIcon($('model-logout'),'x','清除 ChatGPT 登录');
  $('deepseek-key').parentElement.firstChild.textContent='API Key ';$('deepseek-key').placeholder='输入 API Key';
  $('deepseek-test').textContent='测试';$('deepseek-test').title='发送固定测试文字，会产生少量 API 用量';
  const testCost=document.createElement('small');testCost.className='model-test-cost';testCost.textContent='测试会消耗 API 用量';$('deepseek-options').append(testCost);
  const modelFooter=document.createElement('footer');modelFooter.className='model-footer';modelFooter.append($('model-close'));
  modelContent.append($('plus-settings'),loginFallback,$('deepseek-settings'),modelLabel,$('model-capability'),$('deepseek-options'),$('model-status'),modelHelp);
  modelLayout.append(modelNav,modelContent);dialog.replaceChildren(modelHead,providerLabel,modelLayout,modelFooter);
  let state={connected:false,models:[],deepseekConnected:false,deepseekModels:[]},busy=false,settingsBusy=false,revisionBusy=false,history=[],realChat=false,documentGeneration=0,activeProvider='plus';
  const navigationLocks=new Set();let freshChatContext=false;
  const cancel=button('cancel-model-request','取消本次请求');cancel.hidden=true;composer.append(cancel);
  cancel.onclick=async()=>{cancel.disabled=true;try{await bridge.cancelRequest();notice.textContent='正在停止；已发生的服务用量仍由服务方计费。';}finally{cancel.disabled=false;}};
  const selectedModels=new Map();
  const notice=document.querySelector('.compose-note');notice.textContent=bridge?'框选后先检查附件，再发送。图片会消耗模型额度；文字模式不发送截图。':'浏览器可试文字框选；真实截图和模型连接请启动桌面版。';
  bridge?.onTaskProgress?.(progress=>{if(busy)notice.textContent=progress.stage==='synthesis'?`正在合并 ${progress.total} 段笔记…`:`正在全文文字检查：${progress.completed}/${progress.total} 段完成，可取消。`;});
  const hint=composer.querySelector(':scope > div:last-of-type > span');
  if(hint)hint.textContent='尚未连接模型';
  $('send').setAttribute('aria-label','发送问题');
  function info(message){$('model-status').textContent=message;}
  function modelList(provider=$('model-provider').value){return (provider==='plus'?state.models:state.deepseekModels)||[];}
  function selectedModel(){return modelList().find(model=>model.id===$('model-choice').value);}
  function lockControls(){
    const locked=busy||settingsBusy||revisionBusy||navigationLocks.size>0;
    for(const id of ['model-provider','model-choice','plus-login','plus-register-new','model-logout','deepseek-save','deepseek-key','deepseek-clear','deepseek-test'])$(id).disabled=locked;
    providerTabs.forEach(b=>b.disabled=locked);
    $('send').disabled=locked;open.disabled=locked;cancel.hidden=!busy;
    analysisScope.disabled=locked;budgetSelect.disabled=locked;
    const model=selectedModel();
    $('deepseek-thinking').disabled=locked||!model?.thinkingSupported;
    if(!model?.thinkingSupported)$('deepseek-thinking').value='disabled';
    if(!locked){
      $('deepseek-test').disabled=!state.deepseekConnected||!model||$('model-provider').value!=='deepseek';
      $('deepseek-clear').disabled=!state.deepseekConnected;
      $('model-logout').disabled=!state.connected;
    }
  }
  document.addEventListener('study:revision-busy',event=>{revisionBusy=event.detail?.busy===true;lockControls();});
  document.addEventListener('study:navigation-busy',event=>{const {source,busy}=event.detail||{};if(!source)return;if(busy)navigationLocks.add(source);else navigationLocks.delete(source);lockControls();});
  bridge?.onTaskProgress?.(progress=>{if(progress.stage==='navigation'){document.dispatchEvent(new CustomEvent('study:navigation-busy',{detail:{source:'backend',busy:progress.busy}}));}});
  function capability(){
    const model=selectedModel(),provider=$('model-provider').value;
    if(!model)$('model-capability').textContent='连接后选择模型';
    else if(provider==='deepseek'){
      const modalities=Array.isArray(model.inputModalities)?model.inputModalities:[];
      $('model-capability').textContent=(modalities.includes('image')?'文字 · 图片':'文字 · 图片未声明')+' · '+(model.thinkingSupported?'支持思考':'思考未声明');
    }else $('model-capability').textContent='ChatGPT 订阅模型';
    lockControls();
  }
  function options(){
    const provider=$('model-provider').value;
    providerTabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.provider===provider)));
    $('plus-settings').hidden=provider!=='plus';$('deepseek-settings').hidden=provider!=='deepseek';
    $('deepseek-options').hidden=provider!=='deepseek';
    const list=modelList(provider),previous=selectedModels.get(provider)||$('model-choice').value;
    $('model-choice').replaceChildren(...list.map(m=>new Option(m.name||m.id,m.id)));
    if(list.some(model=>model.id===previous))$('model-choice').value=previous;
    if($('model-choice').value)selectedModels.set(provider,$('model-choice').value);
    connect.textContent=provider==='plus'?(state.connected?'ChatGPT 已连接':'连接模型'):(state.deepseekConnected?'DeepSeek 已配置':'连接模型');
    if(hint)hint.textContent=provider==='plus'?(state.connected?'ChatGPT · 订阅额度':'尚未连接模型'):(state.deepseekConnected?'DeepSeek · API 单独计费':'DeepSeek 尚未连接');
    capability();
  }
  connect.onclick=()=>{options();dialog.showModal();};$('model-close').onclick=()=>dialog.close();
  $('model-choice').onchange=()=>{selectedModels.set($('model-provider').value,$('model-choice').value);capability();};
  $('model-provider').onchange=()=>{
    if(busy||settingsBusy){$('model-provider').value=activeProvider;return;}
    const next=$('model-provider').value;
    if(next!==activeProvider){freshChatContext=true;history=[];documentGeneration++;activeProvider=next;info('服务已切换，接下来使用新的会话上下文；之前的对话不会发送到新服务。');notice.textContent='已切换服务并开始新会话上下文。之前显示的对话保留，但不会转发给新服务。';}
    options();
  };
  async function loginChatGPT(newRegistration=false){
    if(!bridge){info('请通过桌面版启动后登录');return;}
    if(busy||settingsBusy)return;settingsBusy=true;lockControls();info('正在请求浏览器打开官方授权页面；如果未出现，请使用下方备用入口。');
    loginPoll=setInterval(async()=>{try{const attempt=await bridge.getLoginAttempt();loginFallback.hidden=!attempt.waiting;loginUrl.value=attempt.url||'';if(attempt.waiting&&attempt.expiresAt)info(`等待官方授权完成，剩余约 ${Math.max(0,Math.ceil((attempt.expiresAt-Date.now())/60000))} 分钟。请保持 ASStudy 打开；未出现浏览器时使用下方备用入口。`);}catch{}},300);
    try{state=await bridge.signIn({newRegistration});options();info('登录完成，可选择模型；尚未发送问题。');}catch(error){info(error.message);}finally{clearInterval(loginPoll);loginFallback.hidden=true;loginUrl.value='';settingsBusy=false;lockControls();}
  }
  $('plus-login').onclick=()=>loginChatGPT();
  newRegistration.onclick=()=>{if(busy||settingsBusy)return;if(confirm('重新注册会在 ChatGPT 中新增一条 ASStudy 授权，并替换本机默认注册。原连接不会自动撤销。普通重登请取消并使用“使用 ChatGPT 登录”。确定继续？'))loginChatGPT(true);};
  $('deepseek-save').onclick=async()=>{
    if(busy||settingsBusy)return;if(!bridge){info('请启动桌面版');return;}
    const key=$('deepseek-key').value.trim();$('deepseek-key').value='';if(!key){info('请输入 DeepSeek API Key。');return;}
    settingsBusy=true;lockControls();info('正在验证 Key 并读取 DeepSeek 模型目录…');
    try{state=await bridge.configureDeepSeek(key);options();info(state.deepseekConnected?'DeepSeek 已验证并连接，模型目录已更新。尚未发送测试问题。':'连接未完成，请检查 Key 后重试。');}catch(error){info('DeepSeek 连接失败：'+error.message+(state.deepseekConnected?' 原有连接保持不变，后续请求仍使用原来的 Key。':''));}finally{settingsBusy=false;lockControls();}
  };
  $('deepseek-test').onclick=async()=>{
    if(busy||settingsBusy)return;if(!bridge||!state.deepseekConnected||!selectedModel()){info('请先连接 DeepSeek 并选择模型。');return;}
    settingsBusy=true;lockControls();info('正在发送固定测试文字，会产生少量 API 用量…');
    try{const result=await bridge.testDeepSeek({model:$('model-choice').value,thinking:$('deepseek-thinking').value});info('测试完成：'+result.text+'。'+usageText(result.usage));}catch(error){info('测试未完成：'+error.message);}finally{settingsBusy=false;lockControls();}
  };
  $('deepseek-clear').onclick=async()=>{
    if(busy||settingsBusy||!bridge)return;settingsBusy=true;lockControls();
    try{state=await bridge.clearDeepSeek();$('deepseek-key').value='';if(activeProvider==='deepseek'){history=[];documentGeneration++;}options();info('已清除本次 DeepSeek Key；ChatGPT 登录保留。');}catch(error){info('清除 DeepSeek 失败：'+error.message);}finally{settingsBusy=false;lockControls();}
  };
  $('model-logout').onclick=async()=>{
    if(busy||settingsBusy||!bridge)return;settingsBusy=true;lockControls();
    try{state=await bridge.logout();if(activeProvider==='plus'){history=[];documentGeneration++;}options();info('已清除 ChatGPT 登录；服务端授权需在服务方管理。');}catch(error){info(error.message);}finally{settingsBusy=false;lockControls();}
  };
  if(bridge){bridge.getStatus().then(value=>{state=value;options();}).catch(error=>info(error.message));const local=document.querySelector('.local-label');if(local)local.textContent='本地桌面版';}
  function usageText(usage){return `输入 ${usage?.input_tokens??usage?.prompt_tokens??'未知'} / 输出 ${usage?.output_tokens??usage?.completion_tokens??'未知'} tokens（含本次工具调用的多轮累计用量）`;}
  function append(role,value){
    if(role==='assistant'&&/^\s*<(?:tool_call|function_call)\b/i.test(value))value='这条旧回复是未执行的工具指令，未完成回答。请重新发送问题；附件与当前文档权限以本次发送为准。';
    const row=document.createElement('section');row.className='study-message '+role;
    const label=document.createElement('strong');label.textContent=role==='user'?'你的问题':'ASStudy';
    const body=document.createElement('div');body.className='study-message-text';if(role==='assistant'&&window.ASStudyMessages)ASStudyMessages.render(body,value);else body.textContent=value;row.append(label,body);const host=window.ASStudyChatWindows?.messageHost?.()||(ui.messagesHost?document.querySelector(ui.messagesHost):null);if(host){host.append(row);row.scrollIntoView({block:'nearest'});}else composer.before(row);return row;
  }
  async function send(){
    if(busy||settingsBusy||revisionBusy||navigationLocks.size)return;
    const question=$('question').value.trim(),attachments=ASStudySelection.getAttachments();if(!question&&!attachments.length)return;
    if(!bridge){notice.textContent='请启动桌面版后连接模型。浏览器预览不会发送问题。';return;}
    if(window.ASStudyChatWindows&&!window.ASStudyChatWindows.getActiveSession()){try{await window.ASStudyChatWindows.newMain({preserveDraft:true});}catch(e){notice.textContent=e.message;return;}}
    const provider=$('model-provider').value,model=$('model-choice').value;
    if(!model||(provider==='plus'&&!state.connected)||(provider==='deepseek'&&!state.deepseekConnected)){dialog.showModal();info('请先连接所选服务并选择模型');return;}
    const modelDefinition=selectedModel();
    if(provider==='deepseek'&&attachments.some(attachment=>attachment.mode!=='text'&&attachment.image)&&!modelDefinition?.inputModalities?.includes('image')){
      notice.textContent='当前 DeepSeek 模型未声明图片输入能力。请选择支持图片的模型，或移除图片附件并重新选择纯文字模式；本次未发送。';return;
    }
    const thinking=provider==='deepseek'&&modelDefinition?.thinkingSupported?$('deepseek-thinking').value:'disabled';
    const editRequest=window.ASStudyEditing?.getRequest()||{mode:'ask'};
    if(editRequest.mode==='edit'&&!allow.checked){notice.textContent='AI 修改需要勾选“允许 AI 按需查阅当前文档的其他页”，再发送修改要求。';return;}
    if(analysisScope.value==='full'&&(!allow.checked||editRequest.mode==='edit'||attachments.length)){notice.textContent='全文文字检查需要授权当前文档，使用问答模式，并先移除选区附件。它覆盖已提取文字，图片与扫描缺口需单独检查。';return;}
    busy=true;lockControls();document.dispatchEvent(new CustomEvent('study:model-busy',{detail:{busy:true}}));const generation=documentGeneration;let pending,proposal;
    try{
      let documentRef;const doc=ASStudyDocuments.getContext();
      if(allow.checked&&doc){notice.textContent='正在准备文档索引…';await ASStudyDocuments.readPages(1,doc.pageCount);documentRef={id:doc.id,revisionId:doc.revisionId};}
      if(generation!==documentGeneration)throw new Error('文件已切换，请重新发送');
      if(!realChat){for(const node of Array.from($('chat-content').children))if(node!==composer&&node!==notice)node.remove();realChat=true;}
      append('user',(question||'请解释所附内容。')+(attachments.length?`\n已附 ${attachments.length} 个选区`:'')+(documentRef?'\n允许按需查阅：'+doc.name:'')+(editRequest.mode==='edit'?'\n修改模式：先预览，确认后应用':''));
      pending=append('assistant','正在分析…');notice.textContent='请求中，请稍候。';
      const result=await bridge.sendMessage({provider,model,thinking,question,attachments,documentRef,history,chatSessionId:window.ASStudyChatWindows?.getActiveSession?.()?.id,resetChatContext:freshChatContext,mode:editRequest.mode,targetIds:editRequest.targetIds,analysisScope:analysisScope.value,maxCalls:Number(budgetSelect.value)});
      if(generation!==documentGeneration){notice.textContent='上一个文件的请求已结束，回答未加入新文件会话。';return;}
      const answerText=result.text.replace(/\[\[(?:source|page):[^\]\n]{1,300}\]\]/g,marker=>{const n=result.citations?.findIndex(c=>c.marker===marker)??-1;return n>=0?`［来源 ${n+1}］`:'［来源未核实］';});
      if(window.ASStudyMessages)ASStudyMessages.render(pending.querySelector('.study-message-text'),answerText);else pending.querySelector('.study-message-text').textContent=answerText;
      if(result.citations?.length){const refs=document.createElement('div');refs.className='study-source-links';
        for(const source of result.citations){const link=button('',source.page?`第 ${source.page} 页 · ${source.label}`:source.label);link.onclick=()=>ASStudyDocuments.jumpToSource(source);refs.append(link);}pending.append(refs);}
      if(result.coverage){const note=document.createElement('p');note.className='study-coverage';note.textContent=`本次查阅页面 ${result.coverage.readPages.length}/${result.coverage.totalPages}，原生/文字对象 ${result.coverage.readBlocks}/${result.coverage.totalBlocks}；查阅记录不代表已完整理解全文。`;pending.append(note);}
      if(result.task){const taskNote=document.createElement('p');taskNote.className='study-coverage';taskNote.textContent=`全文文字检查完成 ${result.task.completedChunks}/${result.task.totalChunks} 段，调用 ${result.task.calls} 次。`+result.task.warnings.join(' ');pending.append(taskNote);}
      proposal=result.proposal;
      if(result.context?.compressed){const n=document.createElement('p');n.className='study-coverage';n.textContent=`较早对话已自动压缩。压缩额外用量：输入 ${result.context.compressionUsage?.input_tokens||0} / 输出 ${result.context.compressionUsage?.output_tokens||0} tokens。上下文大小为估算。`;pending.append(n);}
      history.push({role:'user',content:question||'请解释所附内容。'},{role:'assistant',content:result.text});
      // Prior screenshots are not resent automatically. Their omission is explicit in follow-up context.
      if(attachments.length)history[history.length-2].content+='\n（此前所附选区不会在后续轮次自动重发；需要时请重新添加。）';
      history=history.slice(-20);freshChatContext=false;$('question').value='';ASStudySelection.clear();window.ASStudyChatWindows?.saveDraft?.().catch(()=>{});
      notice.textContent='本次用量：'+usageText(result.usage)+(result.lookups?.length?` · 查阅 ${result.lookups.length} 次`:'');
    }catch(error){if(pending)pending.querySelector('.study-message-text').textContent='本次请求未完成：'+error.message;notice.textContent=error.message;}
    finally{busy=false;lockControls();document.dispatchEvent(new CustomEvent('study:model-busy',{detail:{busy:false}}));}
    if(proposal)document.dispatchEvent(new CustomEvent('study:edit-proposal',{detail:proposal}));
  }
  $('send').onclick=send;$('question').addEventListener('keydown',event=>{if(event.ctrlKey&&event.key==='Enter'){event.preventDefault();send();}});
  document.addEventListener('study:new-chat',()=>{
    if(busy||settingsBusy||revisionBusy||navigationLocks.size)return;
    documentGeneration++;history=[];ASStudySelection.clear();allow.checked=false;$('question').value='';
    for(const node of Array.from($('chat-content').children))if(node!==composer&&node!==notice)node.remove();realChat=true;
    notice.textContent='已开始新会话。已有项目聊天记录保留，之前的对话不会自动发送。';
  });
  document.addEventListener('study:project-context',event=>{
    if(window.ASStudyChatWindows){if(event.detail?.chatSessionId&&event.detail.chatSessionId===window.ASStudyChatWindows.activeId)return;documentGeneration++;history=[];ASStudySelection.clear();allow.checked=false;$('question').value='';$('chat-content').replaceChildren();return;}
    documentGeneration++;history=[];ASStudySelection.clear();allow.checked=false;
    for(const node of Array.from($('chat-content').children))if(node!==composer&&node!==notice)node.remove();
    realChat=true;for(const m of event.detail?.chat||[])if(['user','assistant'].includes(m.role))append(m.role,m.text);
    notice.textContent='项目与记忆范围已更新。聊天记录已恢复，后续问答仅使用当前范围的记忆。';
  });
  document.addEventListener('study:chat-session',event=>{freshChatContext=false;
    documentGeneration++;history=[];if(!event.detail?.preserveDraft){ASStudySelection.clear();allow.checked=false;}realChat=true;
    const host=window.ASStudyChatWindows?.messageHost?.()||$('chat-content');host.replaceChildren();
    for(const m of event.detail?.messages||[])if(['user','assistant'].includes(m.role))append(m.role,m.text);
    if(!event.detail?.preserveDraft)$('question').value=event.detail?.session?.draft||'';notice.textContent='已切换聊天，各窗口记录与草稿分别保留。';
  });
  window.ASStudyChatUI=Object.freeze({captureDraft:()=>$('question').value,getBackground:()=>$('chat-content').innerText.slice(-12000)});
  document.addEventListener('study:document-opened',()=>{bridge?.projectAction?.('context').then(context=>document.dispatchEvent(new CustomEvent('study:project-context',{detail:context}))).catch(()=>{});});
  document.addEventListener('study:revision-updated',event=>{freshChatContext=true;
    documentGeneration++;ASStudySelection.clear();
    // Displayed chat stays; subsequent turns are grounded in the new revision, not stale answers.
    history=[];append('assistant','文档版本已切换。旧回答与引用保留；后续问题将重新查阅当前版本。');
    notice.textContent='文档与索引已更新，可继续提问。旧版本引用会提示版本不同。';
  });
  document.addEventListener('study:document-opened',event=>{
    documentGeneration++;
    history=[];ASStudySelection.clear();allow.checked=false;
    const reading=document.querySelector('.reading-status > span');if(reading)reading.textContent='当前文件：'+event.detail.name+' · '+(event.detail.type==='PDF'?'PDF':event.detail.type+' 静态预览')+' · 框选后可提问';
    const label=ui.documentLabel?document.querySelector(ui.documentLabel):command.querySelector(':scope > span');if(label){if(!ui.documentLabel)label.id='current-document-name';label.textContent=event.detail.name;}
    for(const node of Array.from($('chat-content').children))if(node!==composer&&node!==notice)node.remove();
    realChat=true;
    notice.textContent='文件在本地打开。可框选图表或文字；勾选后允许 AI 按需查阅其他页。';
  });
})();
