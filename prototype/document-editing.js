(function () {
  'use strict';
  const bridge = window.studyDesktop;
  const dependencies=new URL('../node_modules/',document.currentScript.src);
  const toolbar = document.querySelector('.reader-commandbar');
  if (!toolbar) return;
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (id, text, title) => {
    const node = el('button', '', text); node.id = id; node.type = 'button'; node.title = title || text; return node;
  };
  let state = null, mode = 'ask', modelBusy = false, operationBusy = false, refreshToken = 0;
  let staged = null, dialogToken = 0, previewTasks = [], pdfLibrary, visualBusy = false;
  const busy = () => modelBusy || operationBusy;
  const context = () => window.ASStudyDocuments?.getContext();
  const supported = () => Boolean(state && ['PPTX', 'DOCX'].includes(state.type) && state.blocks?.some(block => block.editable));
  const group = el('div', 'document-edit-actions'); group.setAttribute('role', 'group'); group.setAttribute('aria-label', '文档修改与版本');
  const edit = button('document-edit-mode', 'AI 修改', '切换问答 / AI 修改；修改先预览，确认后应用');
  const undo = button('document-undo', '撤销', '撤销本次会话的上一批文档修改（Ctrl+Z）');
  const redo = button('document-redo', '重做', '重新应用已撤销的文档修改（Ctrl+Y）');
  const save = button('document-export', '另存修订版', '另存当前原生文档，原文件保留');
  undo.setAttribute('aria-keyshortcuts', 'Control+Z'); redo.setAttribute('aria-keyshortcuts', 'Control+Y');
  group.append(edit, undo, redo, save); toolbar.append(group);

  const panel = el('section', 'document-edit-context'); panel.hidden = true;
  const hint = el('p', 'document-edit-hint', '在下方描述修改要求。AI 先生成预览，由你确认后整批应用；原文件保留。');
  const label = el('label', 'document-edit-target-label', '修改对象');
  const target = el('select'); target.id = 'document-edit-target'; label.htmlFor = target.id;
  const excerpt = el('p', 'document-edit-excerpt'); excerpt.hidden = true;
  const help = el('p', 'document-edit-hint', '第一版支持现有段落、文本框与表格文字。选区用于说明需求；实际修改以原文件对象为准。');
  panel.append(hint, label, target, excerpt, help);
  document.querySelector('.composer')?.prepend(panel);
  const status = el('p', 'document-edit-status'); status.id = 'document-edit-status'; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  toolbar.insertAdjacentElement('afterend', status);

  const dialog = el('dialog', 'settings-dialog document-edit-dialog'); dialog.id = 'document-edit-dialog';
  dialog.setAttribute('aria-labelledby', 'document-edit-title');
  const header = el('header', 'document-edit-dialog-header');
  const title = el('h2', '', '检查修改'); title.id = 'document-edit-title';
  const close = button('document-edit-close', '放弃修改', '放弃尚未应用的修改'); header.append(title, close);
  const description = el('p', 'document-edit-hint', '下面是待应用的工作副本。确认后整批应用，可通过撤销恢复。');
  const warnings = el('div', 'document-edit-warnings'); warnings.setAttribute('role', 'status');
  const changes = el('div', 'document-edit-changes');
  const visual = el('section', 'document-edit-visual');
  const pageLabel = el('label', 'document-edit-preview-label', '预览页码');
  const pageSelect = el('select'); pageSelect.id = 'document-edit-preview-page'; pageLabel.htmlFor = pageSelect.id;
  const visualNote = el('p', 'document-edit-hint', '文字变长可能改变换行或分页，请检查实际页面。');
  const canvases = el('div', 'document-edit-canvases');
  visual.append(pageLabel, pageSelect, visualNote, canvases);
  const resultStatus = el('p', 'document-edit-result'); resultStatus.id = 'document-edit-result'; resultStatus.setAttribute('role', 'status');
  const footer = el('footer', 'document-edit-dialog-footer');
  const apply = button('document-edit-apply', '应用全部修改'); apply.className = 'primary';
  const discard = button('document-edit-discard', '放弃修改'); footer.append(discard, apply);
  dialog.append(header, description, warnings, changes, visual, resultStatus, footer); document.body.append(dialog);

  function announce(text) { status.textContent = text; }
  function setOperation(value) {
    operationBusy = value;
    document.dispatchEvent(new CustomEvent('study:revision-busy', { detail: { busy: value } }));
    controls();
  }
  function controls() {
    edit.disabled = busy() || !supported() || Boolean(staged);
    edit.setAttribute('aria-pressed', String(mode === 'edit'));
    edit.textContent = mode === 'edit' ? 'AI 修改中' : 'AI 修改';
    undo.disabled = busy() || Boolean(staged) || !state?.canUndo;
    redo.disabled = busy() || Boolean(staged) || !state?.canRedo;
    save.disabled = busy() || Boolean(staged) || !state || !['PPTX', 'DOCX'].includes(state.type);
    target.disabled = busy() || Boolean(staged) || !supported();
    panel.hidden = mode !== 'edit';
    const current = context();
    const matching = staged && current?.id === staged.id && state?.revisionId === staged.revisionId;
    apply.disabled = busy() || visualBusy || !matching || Boolean(staged?.previewError);
    close.disabled = operationBusy; discard.disabled = operationBusy; pageSelect.disabled = visualBusy || operationBusy;
  }
  function targets() {
    const selected = target.value;
    const editable = state?.blocks?.filter(block => block.editable) || [];
    target.replaceChildren(new Option('由 AI 根据要求定位（可选指定对象）', ''));
    for (const block of editable) {
      const location = block.page ? `第 ${block.page} 页 · ` : '';
      const text = String(block.text || '').replace(/\s+/g, ' ').slice(0, 85);
      target.add(new Option(location + text, block.id));
    }
    if (editable.some(block => block.id === selected)) target.value = selected;
    showExcerpt();
  }
  function showExcerpt() {
    const block = state?.blocks?.find(item => item.id === target.value);
    excerpt.hidden = !block; excerpt.textContent = block ? `原文：${block.text}` : '';
  }
  async function refresh() {
    const token = ++refreshToken, doc = context();
    if (!bridge?.getDocumentState || !doc) { state = null; mode = 'ask'; targets(); controls(); return; }
    try {
      const next = await bridge.getDocumentState(doc.id);
      if (token !== refreshToken || context()?.id !== doc.id) return;
      state = next; if (!supported()) mode = 'ask'; targets(); controls();
    } catch (error) {
      if (token !== refreshToken) return;
      state = null; mode = 'ask'; targets(); controls(); announce('文档修改状态暂不可用：' + error.message);
    }
  }
  async function showRevision(result, action, expectedId) {
    const info = result?.document || result;
    if (!info?.data) throw new Error('未收到可显示的版本预览，请重新打开文档。');
    if (context()?.id !== expectedId) { announce('已完成上一份文档的' + action + '；当前文档保持不变。'); return; }
    const page = context()?.currentPage || 1;
    const shown = await window.ASStudyDocuments.openData({ ...info, revisionUpdate: true, page });
    if (!shown) throw new Error('版本已恢复，但预览未能刷新，请重新打开该文件。');
    await refresh(); announce(action + '完成。原文件保持不变；可继续撤销、重做或另存修订版。');
  }
  async function historyAction(method, label) {
    if (busy() || staged || !state || (method === 'undoDocument' ? !state.canUndo : !state.canRedo)) return;
    const id = state.id; setOperation(true); announce('正在' + label + '文档修改…');
    try { await showRevision(await bridge[method](id), label, id); }
    catch (error) { announce(label + '未完成：' + error.message); await refresh(); }
    finally { setOperation(false); }
  }
  edit.addEventListener('click', () => {
    if (busy() || staged || !supported()) return;
    mode = mode === 'ask' ? 'edit' : 'ask'; controls();
    announce(mode === 'edit' ? 'AI 修改模式：发送要求后先检查预览，不会直接覆盖原文件。' : '已切换为问答模式。');
    if (mode === 'edit') document.getElementById('question')?.focus();
  });
  target.addEventListener('change', showExcerpt);
  undo.addEventListener('click', () => historyAction('undoDocument', '撤销'));
  redo.addEventListener('click', () => historyAction('redoDocument', '重做'));
  save.addEventListener('click', async () => {
    if (busy() || staged || !state) return;
    const id = state.id; setOperation(true);
    try { const result = await bridge.exportDocument(id); announce(result?.canceled || result === null ? '已取消另存。' : '当前修订版已另存。'); }
    catch (error) { announce('另存未完成：' + error.message); }
    finally { setOperation(false); }
  });
  document.addEventListener('keydown', event => {
    if (!event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || event.isComposing || event.defaultPrevented || event.repeat) return;
    const key = event.key.toLowerCase(); if (!['z', 'y'].includes(key)) return;
    if (event.composedPath().some(node => node instanceof Element && (node.matches('input,textarea,select') || node.isContentEditable))) return;
    if (document.querySelector('dialog[open]')) return;
    if (busy() || !state) return;
    event.preventDefault(); historyAction(key === 'z' ? 'undoDocument' : 'redoDocument', key === 'z' ? '撤销' : '重做');
  });

  async function library() {
    if (!pdfLibrary) pdfLibrary = import(new URL('pdfjs-dist/build/pdf.mjs', dependencies).href).then(value => {
      value.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.mjs', dependencies).href; return value;
    }).catch(error => { pdfLibrary = null; throw error; });
    return pdfLibrary;
  }
  async function clearPreview() {
    dialogToken++; visualBusy = false;
    const old = previewTasks; previewTasks = [];
    await Promise.allSettled(old.map(task => task.destroy())); canvases.replaceChildren();
  }
  async function renderPreviewPage(token, pdfs, number) {
    if (token !== dialogToken) return;
    visualBusy = true; controls();
    try {
      const fragments = await Promise.all(pdfs.map(async ({ pdf, label }) => {
        const figure = el('figure', 'document-edit-page'), caption = el('figcaption', '', label); figure.append(caption);
        if (number > pdf.numPages) { figure.append(el('p', 'document-edit-hint', '此版本没有对应页。')); return figure; }
        const source = await pdf.getPage(number), base = source.getViewport({ scale: 1 });
        const width = Math.max(280, Math.min(660, (dialog.clientWidth - 120) / pdfs.length));
        const viewport = source.getViewport({ scale: width / base.width }), canvas = el('canvas');
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        canvas.width = Math.ceil(viewport.width * dpr); canvas.height = Math.ceil(viewport.height * dpr);
        canvas.style.width = '100%'; canvas.setAttribute('aria-label', `${label} · 第 ${number} 页`);
        await source.render({ canvasContext: canvas.getContext('2d'), viewport, transform: dpr === 1 ? null : [dpr, 0, 0, dpr, 0, 0] }).promise;
        figure.append(canvas); return figure;
      }));
      if (token === dialogToken) canvases.replaceChildren(...fragments);
    } catch (error) {
      if (token === dialogToken) { resultStatus.textContent = '页面预览失败：' + error.message + '。请放弃本次修改后重试。'; if (staged) staged.previewError = true; }
    } finally { if (token === dialogToken) { visualBusy = false; controls(); } }
  }
  async function loadPreviews(proposal, token) {
    visualBusy = true; controls();
    try {
      const pdfjs = await library();
      const inputs = [{ info: proposal.preview, label: '修改后（待应用）' }];
      if (bridge.getDocumentPreview) {
        const before = await bridge.getDocumentPreview(proposal.id);
        if (before?.data) inputs.unshift({ info: before, label: '修改前（当前版本）' });
      }
      if (token !== dialogToken) return;
      const pdfs = [];
      for (const { info, label } of inputs) {
        if (!info?.data) throw new Error('未收到修订版页面数据');
        const base = new URL('pdfjs-dist/', dependencies);
        const task = pdfjs.getDocument({ data: new Uint8Array(info.data).slice(), cMapUrl: new URL('cmaps/', base).href, cMapPacked: true, standardFontDataUrl: new URL('standard_fonts/', base).href, wasmUrl: new URL('wasm/', base).href, isEvalSupported: false });
        previewTasks.push(task); const pdf = await task.promise;
        if (token !== dialogToken) { await task.destroy(); return; }
        pdfs.push({ pdf, label });
      }
      const count = Math.max(...pdfs.map(item => item.pdf.numPages));
      pageSelect.replaceChildren(...Array.from({ length: count }, (_, index) => new Option(`第 ${index + 1} 页`, String(index + 1))));
      const initial = proposal.changes.find(change => Number.isInteger(change.page))?.page || context()?.currentPage || 1;
      pageSelect.value = String(Math.min(count, Math.max(1, initial)));
      pageSelect.onchange = () => renderPreviewPage(token, pdfs, Number(pageSelect.value));
      await renderPreviewPage(token, pdfs, Number(pageSelect.value));
    } catch (error) {
      if (token === dialogToken) { resultStatus.textContent = '无法生成页面对比：' + error.message + '。请放弃本次修改后重试。'; if (staged) staged.previewError = true; }
    } finally { if (token === dialogToken) { visualBusy = false; controls(); } }
  }
  async function openProposal(proposal) {
    if (!proposal?.proposalId || !Array.isArray(proposal.changes)) { announce('修改方案不完整，未应用。'); return; }
    if (staged) { announce('请先应用或放弃当前修改预览。'); return; }
    await refresh();
    const id = proposal.id || proposal.documentId || proposal.preview?.id;
    const revisionId = proposal.revisionId || proposal.baseRevisionId || state?.revisionId;
    if (!state || context()?.id !== id || state.id !== id || state.revisionId !== revisionId) {
      if (id) await bridge.discardDocumentEdit({ id, proposalId: proposal.proposalId }).catch(() => {});
      announce('文档已切换或版本已变化，本次修改未应用。'); return;
    }
    staged = { ...proposal, id, revisionId }; resultStatus.textContent = '';
    changes.replaceChildren(...proposal.changes.map((change, index) => {
      const row = el('section', 'document-edit-change');
      row.append(el('h3', '', `修改 ${index + 1}${change.page ? ' · 第 ' + change.page + ' 页' : ''}`));
      const columns = el('div', 'document-edit-change-columns');
      for (const [label, value] of [['原文', change.oldText], ['修改后', change.newText]]) {
        const cell = el('div'); cell.append(el('strong', '', label), el('p', '', String(value ?? ''))); columns.append(cell);
      }
      row.append(columns); return row;
    }));
    warnings.replaceChildren(...(proposal.warnings || []).map(warning => el('p', '', typeof warning === 'string' ? warning : warning.message || '此文档存在需要检查的格式。')));
    warnings.hidden = !warnings.childElementCount;
    await clearPreview(); const token = dialogToken;
    dialog.showModal(); controls(); await loadPreviews(staged, token);
  }
  async function discardProposal() {
    if (operationBusy || !staged) return;
    const proposal = staged; setOperation(true);
    try {
      await bridge.discardDocumentEdit({ id: proposal.id, proposalId: proposal.proposalId });
      staged = null; dialog.close(); await clearPreview(); announce('已放弃本次修改，当前文档保持不变。');
    } catch (error) { resultStatus.textContent = '放弃修改未完成：' + error.message; }
    finally { setOperation(false); }
  }
  close.onclick = discardProposal; discard.onclick = discardProposal;
  dialog.addEventListener('cancel', event => { event.preventDefault(); discardProposal(); });
  apply.onclick = async () => {
    if (apply.disabled || !staged) return;
    const proposal = staged;
    if (context()?.id !== proposal.id || state?.revisionId !== proposal.revisionId) { resultStatus.textContent = '文件或版本已变化，请放弃本次预览。'; return; }
    setOperation(true); resultStatus.textContent = '正在应用整批修改…';
    try {
      const result = await bridge.applyDocumentEdit({ id: proposal.id, proposalId: proposal.proposalId });
      staged = null; dialog.close(); await clearPreview(); await showRevision(result, '应用修改', proposal.id);
    } catch (error) { resultStatus.textContent = '应用未完成：' + error.message; announce(resultStatus.textContent); await refresh(); }
    finally { setOperation(false); }
  };
  document.addEventListener('study:document-opened', () => {
    mode = 'ask'; target.value = ''; announce('');
    if (staged && context()?.id !== staged.id) discardProposal();
    refresh();
  });
  document.addEventListener('study:revision-updated', () => { refresh(); });
  document.addEventListener('study:model-busy', event => { modelBusy = event.detail?.busy === true; controls(); });
  document.addEventListener('study:edit-proposal', event => { openProposal(event.detail).catch(error => announce('修改预览未完成：' + error.message)); });
  window.ASStudyEditing = Object.freeze({
    getMode: () => mode,
    getRequest: () => ({ mode, id: state?.id, revisionId: state?.revisionId, ...(target.value ? { targetIds: [target.value] } : {}) }),
    openProposal, refresh,
  });
  controls(); refresh();
})();
