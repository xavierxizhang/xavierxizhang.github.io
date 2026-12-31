"use strict";
const { generated, fields, cases } = window.SDU_DATA;
const $ = id => document.getElementById(id);
const labels = {all:'案例总数',approved:'过签',pending:'Check 中',refused:'拒签',other:'其他'};
const outcomes = Object.keys(labels).slice(1);
$('generated').textContent = generated.slice(0,10).replaceAll('-','.');
$('generated').dateTime = generated.slice(0,10);
const state = { visa:'', field:'', outcome:'all', expanded:false, sort:'interview', ascending:false };
const join = (...parts) => parts.flat().filter(Boolean).join('、');
const esc = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const statusOf = c => outcomes.includes(c.outcome) ? c.outcome : 'other';
const matching = (rows, key) => key === 'all' ? rows : rows.filter(c => statusOf(c) === key);
const subset = () => cases.filter(c => !state.visa || c.visa_type?.endsWith(state.visa));
function compareDates(a,b) {
  // Keep pending or missing dates last in either direction.
  if (!a || !b) return Number(!a) - Number(!b);
  return state.ascending ? a.localeCompare(b) : b.localeCompare(a);
}
function visibleCases() {
  const key = state.sort;
  return matching(subset(),state.outcome).filter(c => !state.field || c.fields.includes(state.field))
    .sort((a,b) => compareDates(a[key], b[key]) || compareDates(a.interview, b.interview));
}
function renderStats(rows){
  $('stats').innerHTML = Object.entries(labels).map(([key,label])=>{
    const n = matching(rows,key).length;
    const percent = rows.length ? +(100*n/rows.length).toFixed(1) : 0;
    return `<button class="metric ${key}" data-status="${key}" ${!n?'disabled':''}>
      <span class="numbers"><span>${label}</span>
      <span class="value">${n}${key==='all'?'':`<small>${percent}%</small>`}</span></span></button>`;
  }).join('');
}
function renderTable(rows) {
  const keys = [...outcomes, 'all'];
  const head = outcomes.map(key=>`<th scope="col" class="${key}">${labels[key]}</th>`).join('');
  let hidden = 0;
  const body = fields.map((field,i) => {
    const group = rows.filter(c=>c.fields.includes(field));
    if(!group.length) {
      hidden++;
      if(!state.expanded) return '';
    }
    const cells = keys.map(key=>{
      const n = matching(group,key).length;
      const active = state.field === field && state.outcome === key;
      return `<td class="${key}">${n ? `<button data-field="${i}" data-status="${key}" aria-pressed="${active}" aria-label="${field}，${key==='all'?'合计':labels[key]} ${n} 条">${n}</button>`:'<span class="zero" aria-label="0">–</span>'}</td>`;
    }).join('');
    return `<tr><th scope="row">${field}</th>${cells}</tr>`;
  }).join('');
  $('table').innerHTML = `<table aria-label="按赴美专业统计签证结果"><thead><tr><th scope="col">赴美专业</th>${head}<th scope="col">合计</th></tr></thead><tbody>${body}</tbody></table>`;
  $('expand').hidden = !hidden;
  $('expand').setAttribute('aria-expanded',state.expanded);
  $('expand').innerHTML = (state.expanded?'收起无案例专业':`展开其余 ${hidden} 个专业`);
}
function school(c) {
  return ['undergrad','master','phd'].map((key,i)=>{
    const name = join(c[key]);
    if(!name || /^(无.+学校|赴美读.+（本次）)$/.test(name))return '';
    return ['本科','硕士','PhD'][i]+' · '+name+(c.studying?.includes(key)?'（在读）':'');
  }).filter(Boolean).join('，');
}
function purpose(c) {
  const raw = (c.purpose_other || c.purpose || '').trim();
  const stage = raw.toLowerCase().replace(/[.\s-]/g, '');
  return ({
    phd:'PhD', '博士':'PhD', '博士生':'PhD',
    postdoc:'postdoc', postdoctoral:'postdoc', '博士后':'postdoc',
    predoc:'predoc', predoctoral:'predoc', '博士前':'predoc',
    visitingscholar:'访问学者', master:'硕士'
  })[stage] || raw;
}
function reviewText(c) {
  if (c.check_days != null) {
    return c.outcome === 'pending' ? `填报时已 Check ${c.check_days} 天` : `Check ${c.check_days} 天`;
  }
  if (c.had_check && c.outcome !== 'pending') return '经 Check 后' + labels[statusOf(c)];
  return c.outcome === 'other' ? c.status : '';
}
const resultText = c => c.result ? c.result+(c.method?'（'+c.method+'）':'') : c.outcome==='pending'?'尚未出结果':'未填写';
function card(c) {
  const key = statusOf(c);
  const visa = c.visa_type?.replace(/^Renew (.+)$/, '$1 续签').replace(/^New (.+)$/, '$1 新签') || '签证类型未提供';
  const location = c.location_other || c.location;
  const meta = [location,purpose(c),c.attempt].filter(Boolean).map(esc).join('<b>·</b>');
  const field = c.fields.join('、');
  const title = c.specialty ? field + ' · ' + c.specialty : field;
  const entry = (name,content) => content ? `<dt>${name}</dt><dd>${esc(content)}</dd>` : '';
  const details = `
      ${entry('原填方向',join(c.field_us,c.field_us_other,c.field_us_detail))}
      ${entry('分类说明',c.fieldNote)}
      ${entry('此前方向',join(c.field_prev,c.field_prev_other,c.field_prev_detail))}
      ${entry('科研背景',join(c.research_bg,c.research_bg_other))}
      ${entry('CSC 资助',c.csc)}
      ${entry('其他经历',join(c.other_exp,c.edu_other))}
      ${entry('上次结果',join(c.prev_result,c.prev_result_other))}
      ${entry('面签提问',join(c.asked,c.asked_other))}
      ${entry('补充材料',join(c.supplement,c.supplement_other))}
      ${entry('结果补充',join(c.status_note,c.status_other,c.card_note))}
      ${entry('个人分享',c.notes)}`.trim();
  return `<article class="panel case">
    <div class="casehead"><span class="badge ${key}">${labels[key]}</span></div>
    <div class="caseTitle"><strong>${esc(title)}</strong><span>${esc(visa)}</span></div>
    ${meta ? `<div class="meta">${meta}</div>` : ''}
    <dl>
      ${entry('面签时间',c.interview)}
      ${entry('出结果时间',resultText(c))}
      ${entry('审核情况',reviewText(c))}
      ${entry('面签回执',c.slip)}
      ${entry('拒签条款',c.refusal_code)}
      ${entry('签证有效期',join(c.validity,c.validity_other).replace(/^(\d+)年签$/, '$1 年'))}
      ${entry('教育经历',c.education || school(c))}
    </dl>
    ${details ? `<details><summary><span>查看详情</span><span>收起详情</span></summary><dl>${details}</dl></details>` : ''}
  </article>`;
}
function renderList(){
  const rows = visibleCases();
  $('count').textContent = rows.length;
  $('list').innerHTML = rows.map(card).join('') || '<p>暂无符合条件的案例</p>';
  const tags = [state.visa, state.field, state.outcome==='all'?'':labels[state.outcome]].filter(Boolean);
  $('filter').innerHTML = tags.length ? `<span>当前筛选　${tags.join(' · ')}</span><button id="clear">清除筛选</button>` : '';
}
function render(){
  const rows = subset();
  document.querySelectorAll('[data-visa]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.visa===state.visa));
  renderStats(rows);
  renderTable(rows);
  renderList();
}
function reset(visa='') {
  Object.assign(state,{visa,field:'',outcome:'all'});
  render();
}
$('visa').onclick = e=>{const btn=e.target.closest('[data-visa]'); if(btn)reset(btn.dataset.visa);};
$('expand').onclick = ()=>{state.expanded=!state.expanded;renderTable(subset());};
$('filter').onclick = e=>{if(e.target.closest('#clear')) {reset(); $('cases').scrollIntoView();}};
$('sort').onclick = e=>{
  const button = e.target.closest('[data-sort]');
  if(!button || state.sort === button.dataset.sort) return;
  state.sort = button.dataset.sort;
  document.querySelectorAll('[data-sort]').forEach(b=>b.setAttribute('aria-pressed', b === button));
  renderList();
};
$('direction').onclick = ()=>{
  state.ascending = !state.ascending;
  const button = $('direction');
  button.textContent = state.ascending ? '正序' : '倒序';
  button.title = state.ascending ? '当前正序，点击切换为倒序' : '当前倒序，点击切换为正序';
  renderList();
};
function drill(e){
  const btn = e.target.closest('[data-status]');
  if (!btn) return;
  state.outcome=btn.dataset.status;
  state.field=fields[btn.dataset.field] || '';
  renderTable(subset());
  renderList();
  $('cases').scrollIntoView();
}
$('table').onclick=drill;
$('stats').onclick=drill;
render();
