(function () {
  'use strict';
  const S = ASStudyStats, T = ASStudyThemes;
  const $ = id => document.getElementById(id);
  const escape = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
  const configKey = 'asstudy.statistics.config.v1', themeKey = 'asstudy.theme.v1';
  let config = S.normalizeConfig(read(configKey, null));
  let themeId = read(themeKey, 'nocturne');
  if (!T.get(themeId)) themeId = T.list()[0].id;
  let texture = read('asstudy.texture.v1', true) !== false;
  let preview = true, timer, plotObserver;
  // This prototype has no actual-document event producer. Demo records are never persisted as real records.
  const demoEvents = S.demoEvents(new Date());
  const actualEvents = [];
  function toast(text) { clearTimeout(timer); $('toast').textContent = text; $('toast').hidden = false; timer = setTimeout(() => $('toast').hidden = true, 4000); }
  const metricLabel = id => S.METRICS.find(row => row.id === id)?.label || '统计';
  const chartLabel = id => S.CHART_TYPES.find(row => row.id === id)?.label || '';
  const color = i => `var(--chart-${i % 5 + 1})`;
  function rowsFor(widget, data) {
    if (widget.metric === 'opensByType') return data.types;
    const field = { minutesByDay: 'minutes', questionsByDay: 'questions', opensByDay: 'opens' }[widget.metric];
    return data.series.map(row => ({ label: row.date.slice(5), value: row[field] }));
  }
  function donut(rows, title, orbit = false, centerLabel = '次文档浏览 · 示例') {
    const total = rows.reduce((sum, row) => sum + row.value, 0);
    const cx = 150, cy = 135, radius = orbit ? 77 : 74, circumference = Math.PI * 2 * radius;
    let offset = 0;
    const centerLines = centerLabel.split(' · ');
    const segments = rows.filter(row => row.value > 0).map((row, index) => {
      const length = row.value / total * circumference;
      const circle = `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${color(index)}" stroke-width="${orbit ? 21 : 22}" stroke-dasharray="${Math.max(0,length-3)} ${circumference}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${cx} ${cy})"><title>${escape(row.label)}：${row.value}</title></circle>`;
      offset += length; return circle;
    }).join('');
    let rays = '';
    if (orbit) for(let i=0;i<100;i++) {
      const angle=i*Math.PI*2/100, inner=100, outer=inner+5+Math.sin(i*1.8)**2*17;
      rays+=`<line x1="${cx+Math.cos(angle)*inner}" y1="${cy+Math.sin(angle)*inner}" x2="${cx+Math.cos(angle)*outer}" y2="${cy+Math.sin(angle)*outer}" stroke="${color(Math.floor(i/25))}" stroke-width="1.2" opacity=".5"/>`;
    }
    return `<svg viewBox="0 0 300 270" role="img" aria-label="${escape(title)}，总计 ${total}">${rays}<circle cx="${cx}" cy="${cy}" r="${radius+23}" stroke="var(--line)" stroke-width=".6" fill="none"/><circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="var(--line)" stroke-width="22"/>${segments}<text x="150" y="137" text-anchor="middle" class="chart-number" style="font-size:39px;fill:var(--text);stroke:none;font-family:var(--font)">${Number(total.toFixed(1))}</text><text x="150" y="159" text-anchor="middle" class="chart-label" style="font-size:16px;fill:var(--muted);stroke:none;font-family:var(--font)"><tspan x="150">${escape(centerLines[0])}</tspan>${centerLines[1]?`<tspan x="150" dy="20">${escape(centerLines[1])}</tspan>`:''}</text></svg>`;
  }
  function plot(rows, type, id, title, dimensions = {}) {
    // Layout in actual CSS pixels rather than stretching a 620×210 drawing.
    // SVG text and tick marks now retain the same proportions at every card size.
    const width = Math.max(160, Math.round(dimensions.width || 620));
    const height = Math.max(130, Math.round(dimensions.height || 210));
    const pad = { top: 18, right: 24, bottom: 34, left: 44 };
    const innerW = width-pad.left-pad.right, innerH = height-pad.top-pad.bottom;
    const max = Math.max(1, ...rows.map(row => row.value));
    const top = Math.max(1, Math.ceil(max / 4) * 4);
    const step = innerW / Math.max(1, rows.length);
    const points = rows.map((row,i) => [pad.left + step*(i+.5), pad.top+innerH*(1-row.value/top)]);
    const grid = Array.from({length:5},(_,i) => {
      const y = pad.top + innerH*i/4;
      return `<line x1="${pad.left}" x2="${width-pad.right}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-width=".6" stroke-dasharray="2 5"/><text x="${pad.left-12}" y="${y+5}" text-anchor="end" class="chart-axis-label">${Number((top*(1-i/4)).toFixed(1))}</text>`;
    }).join('');
    const labels = [0,Math.floor(rows.length/2),rows.length-1].filter((v,i,a)=>a.indexOf(v)===i).map(i=>`<text x="${points[i][0]}" y="${height-7}" text-anchor="middle" class="chart-date-label">${escape(rows[i].label)}</text>`).join('');
    let marks;
    if(type==='bar')marks=rows.map((row,i)=>`<rect x="${pad.left+step*i+step*.2}" y="${points[i][1]}" width="${Math.max(1,step*.6)}" height="${Math.max(0,pad.top+innerH-points[i][1])}" rx="2" fill="${color(i%3)}" opacity=".85"><title>${escape(row.label)}：${row.value}</title></rect>`).join('');
    else {
      const line=points.map(p=>p.join(',')).join(' ');
      const area=`M${pad.left+step*.5},${pad.top+innerH} L${points.map(p=>p.join(',')).join(' L')} L${points.at(-1)[0]},${pad.top+innerH} Z`;
      marks=`<defs><linearGradient id="area-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--chart-1)" stop-opacity=".22"/><stop offset="100%" stop-color="var(--chart-1)" stop-opacity="0"/></linearGradient></defs><path d="${area}" fill="url(#area-${id})" stroke="none"/><polyline points="${line}" fill="none" stroke="var(--chart-1)" stroke-width="2.2" stroke-linejoin="round"/>`+rows.map((row,i)=>`<circle cx="${points[i][0]}" cy="${points[i][1]}" r="3" fill="var(--surface)" stroke="var(--chart-1)" stroke-width="1.3"><title>${escape(row.label)}：${row.value}</title></circle>`).join('');
    }
    return `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMinYMin meet" role="img" aria-label="${escape(title)}">${grid}${marks}${labels}</svg>`;
  }
  function fitPlots(data) {
    plotObserver?.disconnect();
    const definitions = new Map(config.widgets.map(widget => [widget.id, widget]));
    plotObserver = new ResizeObserver(entries => {
      for (const entry of entries) {
        const chart = entry.target, widget = definitions.get(chart.closest('[data-widget-id]')?.dataset.widgetId);
        if (!widget || widget.chart === 'donut' || !chart.querySelector('svg')) continue;
        const width = Math.round(entry.contentRect.width), height = Math.round(entry.contentRect.height);
        if (width < 1 || height < 1 || chart.dataset.plotSize === `${width}x${height}`) continue;
        chart.dataset.plotSize = `${width}x${height}`;
        chart.innerHTML = plot(rowsFor(widget, data), widget.chart, widget.id, widget.title || metricLabel(widget.metric), { width, height });
      }
    });
    document.querySelectorAll('#widgets .chart').forEach(chart => plotObserver.observe(chart));
  }
  function renderDashboard() {
    const data=S.aggregate(preview?demoEvents:actualEvents,{days:config.days,now:new Date()});
    $('data-label').textContent=preview?'示例数据 · 非真实学习记录':'本机记录 · 暂无真实学习数据';
    $('date-range').value=config.days;
    const summary=config.summaryMetrics.map(id=>{const metric=S.SUMMARY_METRICS.find(row=>row.id===id);return[metric.label,data.summary[id],metric.unit];});
    $('summary-metrics').style.gridTemplateColumns=`repeat(${Math.max(1,summary.length)},1fr)`;
    $('summary-metrics').innerHTML=summary.length?summary.map(([label,value,unit])=>`<div class="metric"><div class="metric-label">${label}</div><div class="metric-value">${value.toLocaleString('zh-CN')}<small>${unit}</small></div></div>`).join(''):'<p class="summary-empty">汇总指标已隐藏，可在自定义统计中重新选择。</p>';
    $('hero-orbit').innerHTML=donut(data.types,'文档类型分布',true);
    $('widgets').innerHTML=config.widgets.length?config.widgets.map(widget=>{
      const rows=rowsFor(widget,data), total=rows.reduce((sum,row)=>sum+row.value,0), title=widget.title||metricLabel(widget.metric);
      const unit=S.METRICS.find(row=>row.id===widget.metric).unit;
      const graph=total===0?'<div class="chart-empty"><div>这里会留下你的学习轨迹<small>真实学习器接入后，根据本机记录生成统计</small></div></div>':widget.chart==='donut'?donut(rows,title,false,unit+' · '+metricLabel(widget.metric)):plot(rows,widget.chart,widget.id,title);
      const legend=widget.chart==='donut'&&total?`<div class="legend">${rows.filter(row=>row.value>0).slice(0,8).map((row,i)=>`<span><i style="background:${color(i)}"></i>${escape(row.label)} ${row.value}</span>`).join('')}</div>`:'';
      return `<article class="widget" data-widget-id="${escape(widget.id)}"><div class="widget-head"><h3>${escape(title)}</h3><span>${chartLabel(widget.chart)}</span></div><p class="widget-subtitle">近 ${config.days} 天 · ${unit}${preview?' · 演示数据':''}</p><div class="chart">${graph}</div>${legend}<details class="data-details"><summary>查看图表数据</summary><table><thead><tr><th>日期 / 分类</th><th>${unit}</th></tr></thead><tbody>${rows.map(row=>`<tr><td>${escape(row.label)}</td><td>${row.value}</td></tr>`).join('')}</tbody></table></details></article>`;
    }).join(''):'<div class="empty-widgets">当前未显示图表。可在“自定义统计”中添加，或恢复默认内容。</div>';
    fitPlots(data);
    $('recent-documents').innerHTML=data.recent.length?data.recent.slice(0,3).map(doc=>`<button class="recent-document" data-document="${escape(doc.id)}"><span class="file-kind">${doc.type}</span><span class="file-info"><strong>${escape(doc.title)}</strong><small>${doc.minutes} 分钟 · 示例资料</small></span></button>`).join(''):'<div class="empty-widgets">还没有真实学习记录。点击“学习工作台”查看交互样稿。</div>';
    $('hero-date').textContent=new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'long',day:'numeric',weekday:'long',timeZone:'Asia/Shanghai'}).format(new Date())+' / 我的学习档案';
  }
  function renderThemeOptions() {
    $('theme-options').innerHTML=T.list().map(theme=>`<button class="theme-option" data-theme-choice="${theme.id}" aria-pressed="${theme.id===themeId}" style="--preview-bg:${theme.tokens['--bg']};--preview-panel:${theme.tokens['--surface']};--preview-line:${theme.tokens['--line']};${theme.art?`--preview-art:url('${theme.art}')`:''}"><span class="theme-mini ${theme.art?'has-art':''}"><span></span><span></span><span></span></span><strong>${escape(theme.name)}</strong><p>${escape(theme.description)}</p></button>`).join('');
  }
  function applyTheme(id) {
    const theme=T.apply(id);themeId=id;write(themeKey,id);
    $('hero-art').hidden=!theme.art;$('hero-orbit').hidden=Boolean(theme.art);
    document.documentElement.classList.toggle('texture-off',!texture);
    $('texture-switch').checked=texture;renderThemeOptions();
  }
  function saveConfig(){config=S.normalizeConfig(config);write(configKey,config);renderDashboard();renderWidgetSettings();}
  function renderWidgetSettings() {
    const choices=S.SUMMARY_METRICS.map(metric=>`<label><input type="checkbox" data-summary-toggle="${metric.id}" ${config.summaryMetrics.includes(metric.id)?'checked':''}>${metric.label}</label>`).join('');
    const order=config.summaryMetrics.map((id,index)=>`<span class="summary-order-item">${escape(S.SUMMARY_METRICS.find(row=>row.id===id).label)}<button data-summary-up="${id}" ${index===0?'disabled':''} aria-label="前移${escape(S.SUMMARY_METRICS.find(row=>row.id===id).label)}">前移</button></span>`).join('');
    $('widget-settings').innerHTML=`<section class="summary-settings"><h3>顶部汇总数字</h3><div class="summary-choices">${choices}</div><div class="summary-order">${order}</div></section><h3 class="settings-subheading">统计图表</h3>`+(config.widgets.map((widget,index)=>`<div class="widget-setting" data-setting-id="${escape(widget.id)}"><label>统计指标<select data-config-field="metric">${S.METRICS.map(metric=>`<option value="${metric.id}" ${metric.id===widget.metric?'selected':''}>${metric.label}</option>`).join('')}</select></label><label>图表<select data-config-field="chart">${S.CHART_TYPES.map(chart=>`<option value="${chart.id}" ${chart.id===widget.chart?'selected':''}>${chart.label}</option>`).join('')}</select></label><div class="widget-actions"><button data-widget-action="up" ${index===0?'disabled':''} aria-label="上移第 ${index+1} 张图表">上移</button><button data-widget-action="down" ${index===config.widgets.length-1?'disabled':''} aria-label="下移第 ${index+1} 张图表">下移</button><button data-widget-action="remove" aria-label="移除第 ${index+1} 张图表">移除</button></div></div>`).join('')||'<p>没有图表。添加一个指标，或恢复默认配置。</p>');
    $('add-widget').disabled=config.widgets.length>=8;
  }
  function route(name) {
    const reader=name==='reader';$('home-view').hidden=reader;$('reader-view').hidden=!reader;
    document.querySelectorAll('.shell-header [data-route]').forEach(button=>{if(button.dataset.route===name)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');});
    window.scrollTo(0,0);window.dispatchEvent(new Event('resize'));
  }
  document.addEventListener('click',event=>{
    const nav=event.target.closest('[data-route]');if(nav){route(nav.dataset.route);return;}
    const recent=event.target.closest('[data-document]');if(recent){route('reader');toast('当前打开的是示例课件，真实文档接入尚未完成');return;}
    const theme=event.target.closest('[data-theme-choice]');if(theme){applyTheme(theme.dataset.themeChoice);return;}
    const close=event.target.closest('[data-close]');if(close)$(close.dataset.close).close();
    const moveSummary=event.target.closest('[data-summary-up]');if(moveSummary){const index=config.summaryMetrics.indexOf(moveSummary.dataset.summaryUp);if(index>0){[config.summaryMetrics[index-1],config.summaryMetrics[index]]=[config.summaryMetrics[index],config.summaryMetrics[index-1]];saveConfig();}return;}
    const action=event.target.closest('[data-widget-action]');if(action){const id=action.closest('[data-setting-id]').dataset.settingId,index=config.widgets.findIndex(row=>row.id===id);if(index<0)return;const direction=action.dataset.widgetAction;
      if(direction==='remove')config.widgets.splice(index,1);
      else{const target=index+(direction==='up'?-1:1);if(target<0||target>=config.widgets.length)return;[config.widgets[index],config.widgets[target]]=[config.widgets[target],config.widgets[index]];}
      saveConfig();const focus=document.querySelector(`[data-setting-id="${id}"] [data-widget-action="${direction}"]:not(:disabled)`);(focus||$('add-widget')).focus();
    }
  });
  $('widget-settings').addEventListener('change',event=>{const checkbox=event.target.closest('[data-summary-toggle]');if(checkbox){const id=checkbox.dataset.summaryToggle;config.summaryMetrics=config.summaryMetrics.filter(value=>value!==id);if(checkbox.checked)config.summaryMetrics.push(id);saveConfig();document.querySelector(`[data-summary-toggle="${id}"]`).focus();return;}const select=event.target.closest('[data-config-field]');if(!select)return;const id=select.closest('[data-setting-id]').dataset.settingId;const widget=config.widgets.find(row=>row.id===id);widget[select.dataset.configField]=select.value;if(select.dataset.configField==='metric')widget.title=metricLabel(widget.metric);const field=select.dataset.configField;saveConfig();document.querySelector(`[data-setting-id="${id}"] [data-config-field="${field}"]`).focus();});
  $('theme-button').onclick=()=>{renderThemeOptions();$('theme-dialog').showModal();};
  $('texture-switch').onchange=event=>{texture=event.target.checked;write('asstudy.texture.v1',texture);document.documentElement.classList.toggle('texture-off',!texture);};
  $('customize-button').onclick=()=>{renderWidgetSettings();$('stats-dialog').showModal();};
  $('date-range').onchange=event=>{config.days=Number(event.target.value);saveConfig();};
  $('demo-data').onchange=event=>{preview=event.target.checked;renderDashboard();};
  $('restore-stats').onclick=()=>{config=S.createDefaultConfig();saveConfig();toast('已恢复默认统计内容，未删除任何记录');};
  $('add-widget').onclick=()=>{if(config.widgets.length>=8)return;config.widgets.push({id:'custom-'+crypto.randomUUID(),metric:'opensByDay',chart:'bar',title:'文档浏览'});saveConfig();};
  document.querySelector('.wordmark').onclick=event=>{event.preventDefault();route('home');};
  applyTheme(themeId);renderDashboard();renderWidgetSettings();
  // Public UI inspection surface, no credentials or document contents.
  globalThis.ASStudyPreview=Object.freeze({route,renderThemeOptions,getConfig:()=>structuredClone(config)});
})();
