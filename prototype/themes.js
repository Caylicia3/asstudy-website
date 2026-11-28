/* Theme data is independent of components. Register a new definition to add a theme. */
(function () {
  'use strict';
  const registry = new Map();
  const colorNames = ['--bg', '--surface', '--surface-raised', '--surface-soft', '--text', '--muted', '--line', '--accent', '--accent-soft', '--on-accent', '--chart-1', '--chart-2', '--chart-3', '--chart-4', '--chart-5'];
  const tokenNames = Object.freeze([...colorNames, '--shadow', '--radius', '--texture-opacity']);
  const materials = new Set(['dots', 'canvas', 'paper']);
  const safeColor = /^#[a-f\d]{6}$/i;
  const safeShadow = /^(?:none|\d{1,2}px \d{1,2}px \d{1,2}px(?: \d{1,2}px)? #[a-f\d]{6}(?:[a-f\d]{2})?)$/i;
  function validate(def) {
    if (!def || typeof def !== 'object' || Array.isArray(def)) throw new TypeError('Theme definition must be an object.');
    if (typeof def.id !== 'string' || !/^[a-z][a-z0-9-]{1,39}$/.test(def.id)) throw new TypeError('Invalid theme ID.');
    if (typeof def.name !== 'string' || !def.name.trim() || def.name.length > 40) throw new TypeError('Invalid theme name.');
    if (typeof def.description !== 'string' || def.description.length > 180) throw new TypeError('Invalid theme description.');
    if (!['light', 'dark'].includes(def.mode) || !materials.has(def.material)) throw new TypeError('Invalid theme mode or material.');
    if (!def.tokens || Object.keys(def.tokens).length !== tokenNames.length || tokenNames.some(name => typeof def.tokens[name] !== 'string')) throw new TypeError('Theme tokens must contain exactly the supported semantic tokens.');
    for (const name of colorNames) if (!safeColor.test(def.tokens[name])) throw new TypeError(`Invalid color token: ${name}`);
    if (!safeShadow.test(def.tokens['--shadow'])) throw new TypeError('Invalid shadow token.');
    if (!/^(?:[0-9]|[12][0-9]|3[0-2])px$/.test(def.tokens['--radius'])) throw new TypeError('Invalid radius token.');
    const opacity = def.tokens['--texture-opacity'];
    if (!/^(?:0(?:\.\d{1,3})?|1(?:\.0{1,3})?)$/.test(opacity)) throw new TypeError('Invalid texture opacity.');
    if (def.art !== undefined && (typeof def.art !== 'string' || !/^assets\/[a-zA-Z0-9/_-]+\.(?:jpg|jpeg|png|webp)$/.test(def.art))) throw new TypeError('Artwork must be a local assets image path.');
    return Object.freeze({ id: def.id, name: def.name, description: def.description, mode: def.mode, material: def.material,
      tokens: Object.freeze(Object.fromEntries(tokenNames.map(name => [name, def.tokens[name]]))), ...(def.art ? { art: def.art } : {}) });
  }
  function register(def) {
    const valid = validate(def);
    if (registry.has(valid.id)) throw new Error(`Theme already registered: ${valid.id}`);
    registry.set(valid.id, valid);
    return valid;
  }
  function list() { return Object.freeze(Array.from(registry.values())); }
  function get(id) { return registry.get(id); }
  function apply(id, root = document.documentElement) {
    const theme = get(id);
    if (!theme) throw new Error(`Unknown theme: ${id}`);
    if (!root?.style?.setProperty || typeof root.setAttribute !== 'function') throw new TypeError('Theme root must be an element.');
    for (const name of tokenNames) root.style.setProperty(name, theme.tokens[name]);
    root.style.setProperty('--art-url', theme.art ? `url("${theme.art}")` : 'none');
    root.style.colorScheme = theme.mode;
    root.setAttribute('data-theme', theme.id);
    root.setAttribute('data-mode', theme.mode);
    root.setAttribute('data-material', theme.material);
    root.setAttribute('data-art', String(Boolean(theme.art)));
    return theme;
  }
  register({
    id: 'nocturne', name: '夜曲', description: '石墨色框架、细密圆点与香槟色标记，让学习像夜间的一盏台灯。', mode: 'dark', material: 'dots',
    tokens: { '--bg': '#171918', '--surface': '#232624', '--surface-raised': '#2c302c', '--surface-soft': '#1e211f', '--text': '#e7e4da', '--muted': '#b7baae', '--line': '#42483f', '--accent': '#d6bc88', '--accent-soft': '#3d382b', '--on-accent': '#29261e', '--chart-1': '#d6bc88', '--chart-2': '#9fb3a3', '--chart-3': '#b49b8d', '--chart-4': '#98a9b0', '--chart-5': '#b2a4bd', '--shadow': '0px 18px 44px #00000038', '--radius': '16px', '--texture-opacity': '0.23' }
  });
  register({
    id: 'atelier', name: '画室', description: '油画从窗框透入，深褐与青灰色面板让资料、笔记与思考分层展开。', mode: 'dark', material: 'canvas', art: 'assets/wheat-field.jpg',
    tokens: { '--bg': '#222523', '--surface': '#303630', '--surface-raised': '#3b4239', '--surface-soft': '#282e29', '--text': '#f1eadb', '--muted': '#c4c6b8', '--line': '#59604f', '--accent': '#dcc794', '--accent-soft': '#464431', '--on-accent': '#302e20', '--chart-1': '#dcc794', '--chart-2': '#afbd9c', '--chart-3': '#c8a48e', '--chart-4': '#8da8a2', '--chart-5': '#b8a8bd', '--shadow': '0px 18px 46px #11171352', '--radius': '14px', '--texture-opacity': '0.18' }
  });
  register({
    id: 'porcelain', name: '瓷白', description: '象牙色纸面、蓝墨色标记与浅浅纤维纹理，把工作台变成安静的学习画廊。', mode: 'light', material: 'paper',
    tokens: { '--bg': '#e5e4dd', '--surface': '#f6f5ee', '--surface-raised': '#fffef8', '--surface-soft': '#eaece5', '--text': '#293b43', '--muted': '#586b70', '--line': '#c9cec7', '--accent': '#3c627a', '--accent-soft': '#e1e9eb', '--on-accent': '#fffef8', '--chart-1': '#3c627a', '--chart-2': '#64785c', '--chart-3': '#916f56', '--chart-4': '#75638c', '--chart-5': '#927b3e', '--shadow': '0px 14px 38px #273b3e12', '--radius': '15px', '--texture-opacity': '0.28' }
  });
  globalThis.ASStudyThemes = Object.freeze({ register, list, get, apply });
})();
