/* Finite, interruptible feedback for study actions. No ornamental motion loops. */
(function () {
  'use strict';
  const storageKey = 'asstudy.motion.v1';
  const modes = new Set(['off', 'subtle', 'full']);
  const root = document.documentElement;
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let mode = 'subtle';
  try { const saved = localStorage.getItem(storageKey); if (modes.has(saved)) mode = saved; } catch {}
  const animations = new Set();
  const pressed = new Map();
  const drawn = new WeakSet();
  const entries = new Map();
  const selection = document.getElementById('motion-mode');
  const note = document.getElementById('motion-note');

  function getEffectiveMode() {
    return preference.matches || document.hidden ? 'off' : mode;
  }
  function cancelAll() {
    for (const animation of animations) animation.cancel();
    animations.clear();
    for (const element of pressed.values()) element.classList.remove('motion-pressed');
    pressed.clear();
    entries.clear();
  }
  function sync() {
    const effective = getEffectiveMode();
    root.dataset.motion = effective;
    if (selection) selection.value = mode;
    if (note) note.textContent = preference.matches ? '系统已开启减弱动态效果，当前不播放动效。' :
      mode === 'off' ? '已关闭交互动效；山峦动静可单独设置。' : mode === 'full' ? '完整反馈；拖动分栏始终实时跟随。' : '轻量交互反馈；山峦动静单独设置。';
    if (effective === 'off') cancelAll();
  }
  function setMode(value) {
    if (!modes.has(value)) throw new TypeError('Unknown motion mode.');
    cancelAll();
    mode = value;
    try { localStorage.setItem(storageKey, mode); } catch {}
    sync();
    return mode;
  }
  function run(element, frames, duration) {
    if (getEffectiveMode() === 'off' || !element.isConnected || !element.getClientRects().length || typeof element.animate !== 'function') return null;
    const animation = element.animate(frames, { duration, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'none' });
    animations.add(animation);
    const finish = () => { animations.delete(animation); if (entries.get(element) === animation) entries.delete(element); };
    animation.addEventListener('finish', finish, { once: true });
    animation.addEventListener('cancel', finish, { once: true });
    return animation;
  }
  function entry(element) {
    if (entries.has(element)) { entries.get(element).cancel(); entries.delete(element); }
    if (element.hidden || (element instanceof HTMLDialogElement && !element.open)) return;
    const full = getEffectiveMode() === 'full';
    const animation = run(element, [
      { opacity: .72, transform: `translateY(${full ? 8 : 3}px)` },
      { opacity: 1, transform: 'translateY(0)' },
    ], full ? 260 : 160);
    if (animation) entries.set(element, animation);
  }
  const buttonSelector = '.primary, .workspace-entry';
  document.addEventListener('pointerdown', event => {
    if (getEffectiveMode() === 'off' || event.button !== 0) return;
    const button = event.target.closest?.(buttonSelector);
    if (!button || button.disabled) return;
    button.classList.add('motion-pressed');
    pressed.set(event.pointerId, button);
    const color = getComputedStyle(root).getPropertyValue('--accent').trim();
    run(button, [{ boxShadow: 'inset 0 0 0 0px transparent' }, { boxShadow: `inset 0 0 0 2px ${color}` }], getEffectiveMode() === 'full' ? 180 : 100);
  }, { passive: true });
  function release(event) {
    const button = pressed.get(event.pointerId);
    if (button) button.classList.remove('motion-pressed');
    pressed.delete(event.pointerId);
  }
  document.addEventListener('pointerup', release, { passive: true });
  document.addEventListener('pointercancel', release, { passive: true });
  window.addEventListener('blur', () => { for (const element of pressed.values()) element.classList.remove('motion-pressed'); pressed.clear(); });

  function charts(container) {
    if (getEffectiveMode() === 'off' || !container.getClientRects().length) return;
    for (const line of container.querySelectorAll('svg polyline')) {
      if (drawn.has(line)) continue;
      drawn.add(line);
      let length;
      try { length = line.getTotalLength(); } catch { continue; }
      if (!Number.isFinite(length) || length <= 0 || length > 1000000) continue;
      run(line, [
        { strokeDasharray: `${length} ${length}`, strokeDashoffset: length, opacity: .65 },
        { strokeDasharray: `${length} ${length}`, strokeDashoffset: 0, opacity: 1 },
      ], getEffectiveMode() === 'full' ? 640 : 360);
    }
    for (const bar of container.querySelectorAll('svg rect[height][y]')) {
      if (drawn.has(bar) || bar.closest('defs,clipPath,mask')) continue;
      drawn.add(bar);
      const height = Number(bar.getAttribute('height'));
      if (!Number.isFinite(height) || height <= 0) continue;
      run(bar, [
        { transform: 'scaleY(.35)', transformOrigin: 'center bottom', transformBox: 'fill-box', opacity: .7 },
        { transform: 'scaleY(1)', transformOrigin: 'center bottom', transformBox: 'fill-box', opacity: 1 },
      ], getEffectiveMode() === 'full' ? 520 : 300);
    }
  }
  const views = ['home-view', 'reader-view'].map(id => document.getElementById(id)).filter(Boolean);
  const dialogs = Array.from(document.querySelectorAll('dialog'));
  const observer = new MutationObserver(records => {
    for (const record of records) {
      const element = record.target;
      if (element.hidden || (element instanceof HTMLDialogElement && !element.open)) {
        entries.get(element)?.cancel(); entries.delete(element);
        for (const animation of animations) if (element.contains(animation.effect?.target)) animation.cancel();
      } else entry(element);
    }
    const home = document.getElementById('home-view');
    if (home && !home.hidden) {
      const widgets = document.getElementById('widgets');
      if (widgets) charts(widgets);
    }
  });
  for (const element of views) observer.observe(element, { attributes: true, attributeFilter: ['hidden'] });
  for (const element of dialogs) observer.observe(element, { attributes: true, attributeFilter: ['open'] });
  const widgets = document.getElementById('widgets');
  if (widgets) new MutationObserver(() => charts(widgets)).observe(widgets, { childList: true, subtree: true });
  const workspace = document.getElementById('workspace');
  if (workspace) new MutationObserver(() => {
    // A width transition already in progress must stop immediately on drag start.
    if (document.body.classList.contains('resizing')) {
      for (const animation of workspace.getAnimations()) if (animation.transitionProperty === 'grid-template-columns') animation.cancel();
    }
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  if (selection) selection.addEventListener('change', () => setMode(selection.value));
  preference.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  sync();
  if (widgets && !document.getElementById('home-view')?.hidden) charts(widgets);
  globalThis.ASStudyMotion = Object.freeze({ setMode, getMode: () => mode, getEffectiveMode });
})();
