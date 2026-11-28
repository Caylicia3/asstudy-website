(function () {
  'use strict';
  const freezeRows = rows => Object.freeze(rows.map(row => Object.freeze(row)));
  const METRICS = freezeRows([
    { id: 'minutesByDay', label: '每日学习时长', unit: '分钟' },
    { id: 'opensByType', label: '文档类型分布', unit: '次' },
    { id: 'questionsByDay', label: '每日提问次数', unit: '次' },
    { id: 'opensByDay', label: '每日打开次数', unit: '次' },
  ]);
  const CHART_TYPES = freezeRows([
    { id: 'line', label: '折线图' }, { id: 'bar', label: '柱状图' }, { id: 'donut', label: '环形图' },
  ]);
  const SUMMARY_METRICS = freezeRows([
    { id: 'documents', label: '学习文档', unit: '份' },
    { id: 'minutes', label: '学习时长', unit: '分钟' },
    { id: 'questions', label: '提问次数', unit: '次' },
    { id: 'activeDays', label: '活跃天数', unit: '天' },
  ]);
  const DEFAULT_WIDGETS = freezeRows([
    { id: 'activity', metric: 'minutesByDay', chart: 'line', title: '学习节奏' },
    { id: 'filetypes', metric: 'opensByType', chart: 'donut', title: '学习内容' },
    { id: 'questions', metric: 'questionsByDay', chart: 'bar', title: '提问记录' },
  ]);
  const TYPES = ['PDF', 'DOCX', 'PPTX', 'XLSX'];
  const DAY = 86_400_000;
  const OFFSET = 8 * 3_600_000;
  const validDays = n => [7, 30, 90].includes(n) ? n : 30;
  const clean = (v, length) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, length) : '';
  const round = n => Math.round((n + Number.EPSILON) * 10) / 10;
  const dateKey = ms => new Date(ms + OFFSET).toISOString().slice(0, 10);

  function createDefaultConfig() {
    return { version: 1, days: 30, summaryMetrics: SUMMARY_METRICS.map(row => row.id), widgets: DEFAULT_WIDGETS.map(row => ({ ...row })) };
  }

  function normalizeConfig(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return createDefaultConfig();
    const summaryMetrics = Array.isArray(input.summaryMetrics)
      ? [...new Set(input.summaryMetrics.filter(id => SUMMARY_METRICS.some(metric => metric.id === id)))].slice(0, 4)
      : SUMMARY_METRICS.map(row => row.id);
    const result = { version: 1, days: validDays(input.days), summaryMetrics, widgets: [] };
    if (!Array.isArray(input.widgets)) result.widgets = createDefaultConfig().widgets;
    else {
      const used = new Set();
      for (const [index, item] of input.widgets.slice(0, 40).entries()) {
        if (!item || typeof item !== 'object' || !METRICS.some(metric => metric.id === item.metric)) continue;
        const id = clean(item.id, 48).replace(/[^a-zA-Z0-9_-]/g, '') || `widget-${index + 1}`;
        if (used.has(id)) continue;
        used.add(id);
        const chart = CHART_TYPES.some(type => type.id === item.chart) ? item.chart : item.metric === 'opensByType' ? 'donut' : 'bar';
        const title = clean(item.title, 80);
        result.widgets.push({ id, metric: item.metric, chart, ...(title ? { title } : {}) });
        if (result.widgets.length >= 8) break;
      }
      if (input.widgets.length && !result.widgets.length) result.widgets = createDefaultConfig().widgets;
    }
    return result;
  }

  function aggregate(events, options = {}) {
    const days = validDays(options.days);
    const now = options.now === undefined ? Date.now() : new Date(options.now).getTime();
    if (!Number.isFinite(now)) throw new TypeError('统计结束时间无效');
    const endOfDayStart = Math.floor((now + OFFSET) / DAY) * DAY - OFFSET;
    const start = endOfDayStart - (days - 1) * DAY;
    const rows = new Map();
    for (let day = 0; day < days; day++) {
      const date = dateKey(start + day * DAY);
      rows.set(date, { date, seconds: 0, opens: 0, questions: 0 });
    }
    const docs = new Map(), typeCounts = new Map(TYPES.map(type => [type, 0])), ids = new Set(), active = new Set();
    let seconds = 0, questions = 0;
    for (const event of Array.isArray(events) ? events : []) {
      if (!event || typeof event !== 'object' || !TYPES.includes(event.type) ||
          !['open', 'reading', 'question'].includes(event.kind)) continue;
      const id = clean(event.id, 200), documentId = clean(event.documentId, 200);
      const timestamp = typeof event.timestamp === 'string' ? Date.parse(event.timestamp) : NaN;
      if (!id || !documentId || ids.has(id) || !Number.isFinite(timestamp) || timestamp < start || timestamp > now) continue;
      ids.add(id);
      const date = dateKey(timestamp), row = rows.get(date);
      if (!row) continue;
      active.add(date);
      const duration = event.kind === 'reading' && Number.isFinite(event.durationSeconds) && event.durationSeconds > 0 ? event.durationSeconds : 0;
      // Synthetic and imported events only. No activity timers or telemetry are installed here.
      row.seconds += duration;
      seconds += duration;
      if (event.kind === 'open') { row.opens++; typeCounts.set(event.type, typeCounts.get(event.type) + 1); }
      if (event.kind === 'question') { row.questions++; questions++; }
      let doc = docs.get(documentId);
      if (!doc) {
        doc = { id: documentId, title: clean(event.title, 200) || '未命名文档', type: event.type, lastOpened: new Date(timestamp).toISOString(), seconds: 0 };
        docs.set(documentId, doc);
      }
      doc.seconds += duration;
      if (timestamp >= Date.parse(doc.lastOpened)) {
        doc.lastOpened = new Date(timestamp).toISOString();
        doc.title = clean(event.title, 200) || doc.title;
        doc.type = event.type;
      }
    }
    return {
      summary: { documents: docs.size, minutes: round(seconds / 60), questions, activeDays: active.size },
      series: Array.from(rows.values(), row => ({ date: row.date, minutes: round(row.seconds / 60), opens: row.opens, questions: row.questions })),
      types: Array.from(typeCounts, ([label, value]) => ({ label, value })),
      recent: Array.from(docs.values()).sort((a, b) => b.lastOpened.localeCompare(a.lastOpened) || a.id.localeCompare(b.id))
        .map(({ seconds, ...doc }) => ({ ...doc, minutes: round(seconds / 60) })),
    };
  }

  function demoEvents(now = new Date()) {
    const nowMs = new Date(now).getTime();
    if (!Number.isFinite(nowMs)) throw new TypeError('演示时间无效');
    const today = Math.floor((nowMs + OFFSET) / DAY) * DAY - OFFSET;
    const docs = [
      ['calculus', '导数与差商', 'PDF'], ['c-lab', 'C语言实验报告', 'DOCX'],
      ['intro', '信息技术导论', 'PPTX'], ['study-plan', '课程学习计划', 'XLSX'],
      ['limits', '极限与连续练习', 'PDF'], ['notes', '程序设计复习笔记', 'DOCX'],
    ];
    const events = [];
    for (let ago = 29; ago >= 0; ago--) {
      if ([4, 11, 18, 25].includes(ago)) continue;
      const [documentId, title, type] = docs[ago % docs.length];
      const at = Math.min(today - ago * DAY + (9 + ago % 8) * 3_600_000, nowMs);
      const base = { documentId, title, type, timestamp: new Date(at).toISOString() };
      events.push({ ...base, id: `demo-${ago}-open`, kind: 'open' });
      events.push({ ...base, id: `demo-${ago}-reading`, kind: 'reading', durationSeconds: (12 + ago * 7 % 44) * 60 });
      for (let q = 0; q < (ago * 3 + 1) % 5; q++) events.push({ ...base, id: `demo-${ago}-question-${q}`, kind: 'question' });
    }
    return events;
  }

  globalThis.ASStudyStats = Object.freeze({ METRICS, CHART_TYPES, SUMMARY_METRICS, DEFAULT_WIDGETS,
    createDefaultConfig, normalizeConfig, aggregate, demoEvents, metadata: Object.freeze({ mode: 'demo', timezone: 'Asia/Shanghai', telemetry: false }) });
})();
