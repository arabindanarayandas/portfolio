import { html, render, useEffect, useState, useRef } from './lib/preact.js';
import { CLIENT, W, COHORTS, cohort, person, FOCUS, TERMS, GRADE_WHY, r1, mean } from './data.js';

// ---------- small helpers ----------
const f1 = x => (x == null ? '\u2014' : x.toFixed(1));
const f0 = x => (x == null ? '\u2014' : String(Math.round(x)));
const first = x => x.name.split(' ')[0];
const pct = (a, b) => Math.round((100 * a) / b);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
const store = {
  get: (k, d) => { try { const v = localStorage.getItem('tad-' + k); return v == null ? d : v; } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem('tad-' + k, v); } catch (e) { /* storage blocked: keep going */ } }
};
const heat = w => { const v = w == null ? null : Math.round(w); return v == null ? '#EEF0F3' : v >= 75 ? '#1F6FB8' : v >= 70 ? '#6FA8DC' : v >= 65 ? '#BBD6EF' : v >= 60 ? '#F6D9A8' : '#F2B8A8'; };
const heatInk = v => (v != null && Math.round(v) >= 75 ? '#FFF' : '#16212C');
const toneOf = v => (v >= 70 ? 'good' : v >= 60 ? 'warn' : 'bad');
const lp = (c, p) => `#/learner/${c}/${p}`;
const mp = (c, p, n) => `#/learner/${c}/${p}/m/${n}`;
let toastSet = () => {};
const toast = msg => toastSet(msg);

const download = (name, text) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
};
const csvCell = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const learnersCsv = c => [['Rank', 'Learner', 'Role', 'Status', 'Progress %', 'Modules done', 'Learnability', 'Effectiveness', 'Communication', 'AI code kept unedited, last 3 tasks %', 'Last active'],
  ...c.people.map(x => [x.rank || '', x.name, x.role, x.status.label, x.progress, `${x.fin.length} of ${c.modules.length}`, f1(x.learn), f1(x.eff), f1(x.comm), x.aiLast3 ?? '', x.lastSeen])].map(r => r.map(csvCell).join(',')).join('\n');

// ---------- icons ----------
const I = {
  home: html`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>`,
  group: html`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.6c2.6.2 4.6 2 5.4 4.9"/></svg>`,
  list: html`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>`,
  doc: html`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h8M9 17h6"/></svg>`,
  help: html`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M9.5 9.2a2.6 2.6 0 0 1 5 1c0 1.8-2.5 2.2-2.5 4M12 17.5h.01"/></svg>`,
  spark: html`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/></svg>`,
  up: html`<svg width="16" height="16" viewBox="0 0 16 16" aria-label="Rising"><path d="M3 11l4-4 3 3 3-4" fill="none" stroke="#0A6B4B" stroke-width="2"/></svg>`,
  down: html`<svg width="16" height="16" viewBox="0 0 16 16" aria-label="Falling"><path d="M3 5l4 4 3-3 3 4" fill="none" stroke="#A82A32" stroke-width="2"/></svg>`,
  flat: html`<svg width="16" height="16" viewBox="0 0 16 16" aria-label="Steady"><path d="M3 8h10" fill="none" stroke="#4F5D6B" stroke-width="2"/></svg>`,
  arrow: html`<svg width="26" height="14" viewBox="0 0 26 14" aria-hidden="true"><path d="M1 7h22M17 2l6 5-6 5" fill="none" stroke="#4F5D6B" stroke-width="2"/></svg>`
};
const trend = x => { if (x.fin.length < 2) return ''; const a = x.fin[x.fin.length - 1].learn, b = x.fin[x.fin.length - 2].learn; return a - b > 1.5 ? I.up : b - a > 1.5 ? I.down : I.flat; };

// ---------- shared pieces ----------
const Src = ({ k }) => html`<span class=${'src ' + k}>${{ m: 'Measured', j: 'AI-judged', w: 'AI-written' }[k]}</span>`;
const Tag = ({ tone, children }) => html`<span class=${'tag ' + tone}>${children}</span>`;
const Grade = ({ g, label }) => html`<span class=${'grade ' + g} title=${label ? `${label}: ${g}` : g}>${label ? label[0] + ' ' : ''}${g}</span>`;

const Info = ({ k, left }) => {
  const [open, set] = useState(false), ref = useRef();
  useEffect(() => {
    if (!open) return;
    const close = e => { if (ref.current && !ref.current.contains(e.target)) set(false); };
    const esc = e => { if (e.key === 'Escape') set(false); };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  const t = TERMS[k];
  return html`<span class="info-wrap" ref=${ref}><button type="button" class="ibtn" aria-expanded=${open} aria-label=${'What is ' + t[0] + '?'} onClick=${() => set(!open)}>i</button>
    ${open && html`<span class=${'pop' + (left ? ' left' : '')} role="dialog" aria-label=${t[0]}><b>${t[0]}</b><span>${t[2]}</span><span><strong>How it's worked out.</strong> ${t[3]}</span><span><strong>What it is not.</strong> ${t[4]}</span><a href=${'#/scores'}>Full scoring guide</a></span>`}</span>`;
};

const Answer = ({ text, watch }) => html`<section class="answer" aria-label="The answer"><div class="top"><span class="lab">The answer</span><${Src} k="w" /></div><p>${text}</p>${watch && html`<p class="w">${watch}</p>`}</section>`;
const Kpi = ({ label, value, unit, sub, info, href, left }) => {
  const body = html`<span class="l">${label}${info && html`<${Info} k=${info} left=${left} />`}</span><span class="v num">${value}${unit && html` <small>${unit}</small>`}</span>${sub && html`<span class="d">${sub}</span>`}`;
  return href ? html`<a class="card kpi" href=${href}>${body}</a>` : html`<div class="card kpi">${body}</div>`;
};
const Crumbs = ({ items }) => html`<nav class="crumbs" aria-label="You are here">${items.map((it, j) => html`${j > 0 && html`<span aria-hidden="true">/</span>`}${it[1] ? html`<a href=${it[1]}>${it[0]}</a>` : html`<span aria-current="page">${it[0]}</span>`}`)}</nav>`;
const PageHead = ({ eyebrow, title, sub, children }) => html`<header class="ph"><div class="t"><span class="eyebrow">${eyebrow}</span><h1>${title}</h1>${sub && html`<span class="sub">${sub}</span>`}</div><div class="acts">${children}</div></header>`;
const Bar = ({ v, wide, color }) => html`<span class=${'bar' + (wide ? ' wide' : '')}><span style=${`width:${Math.max(0, Math.min(100, v))}%;${color ? 'background:' + color : ''}`}></span></span>`;

// ---------- frame ----------
const Shell = ({ route, role, children }) => {
  const [open, setOpen] = useState(false);
  const who = CLIENT.people[role];
  const on = k => (route.startsWith(k) ? 'on' : '');
  const orion = COHORTS[0], need = orion.people.filter(x => x.status.k !== 'ok').length;
  useEffect(() => setOpen(false), [route]);
  return html`<header class="head"><button type="button" class="menu-btn" aria-expanded=${open} onClick=${() => setOpen(!open)}>Menu</button><a href="#/portfolio" aria-label="Analytics home"><img src="media/logo.png" alt="Trumio" width="125" height="30" /></a><span class="prod">Analytics</span><span class="sp"></span>
    <span class="client">Workspace <b>${CLIENT.name}</b> <span class="demo-pill">Demo data</span></span>
    <div class="who"><div><b>${who.name}</b><small>${who.role}</small></div><i aria-hidden="true">${who.name.split(' ').map(s => s[0]).join('')}</i></div></header>
  <div class="frame"><nav class=${'nav' + (open ? ' open' : '')} aria-label="Analytics">
    <a class=${on('portfolio')} href="#/portfolio">${I.home}Overview</a>
    <span class="grp">Cohorts</span>
    ${COHORTS.map(c => html`<a class=${route === 'cohort/' + c.id ? 'on' : ''} href=${'#/cohort/' + c.id}>${I.group}${c.cohort}${c.status === 'active' && need > 0 && html`<span class="dot warn">${need}</span>`}</a>`)}
    ${role === 'admin' && html`<span class="grp">People</span><a class=${route.startsWith('cohort/orion/learners') || route.startsWith('learner/') ? 'on' : ''} href="#/cohort/orion/learners">${I.list}Learners</a>`}
    <span class="grp">More</span>
    <a class=${on('reports')} href="#/reports">${I.doc}Reports</a>
    <a class=${on('scores')} href="#/scores">${I.help}How scores work</a>
    ${role === 'admin' && html`<a class=${route.endsWith('/next') ? 'on' : ''} href=${lp('orion', FOCUS.id) + '/next'}>${I.spark}Phase 2 preview</a>`}
    <span class="foot">Data updated ${CLIENT.updated}. All people and companies are samples.</span></nav>
  <main class="main" id="main">${children}</main></div>`;
};

// ---------- charts ----------
const ModuleChart = ({ x }) => {
  const mods = x.fin; if (!mods.length) return html`<p class="empty-state">No finished modules yet.</p>`;
  const Wd = 900, H = 270, x0 = 46, gap = (Wd - x0 - 20) / mods.length, bw = Math.min(34, gap / 3.2);
  const y = v => 230 - 2 * v;
  const pts = mods.map((m, j) => [x0 + gap * j + gap / 2, y(m.learn)]);
  return html`<svg viewBox=${`0 0 ${Wd} ${H}`} width="100%" role="img" aria-label=${'Effectiveness, communication and learnability for each finished module'}>
    ${[0, 25, 50, 75, 100].map(g => html`<line x1=${x0} x2=${Wd - 10} y1=${y(g)} y2=${y(g)} stroke="#EEF0F3" /><text x=${x0 - 8} y=${y(g) + 4} font-size="11" text-anchor="end" fill="#4F5D6B">${g}</text>`)}
    ${mods.map((m, j) => { const cx = x0 + gap * j + gap / 2; return html`<a href=${mp(x.cohortId, x.id, m.n)}><rect x=${cx - bw - 3} y=${y(m.eff)} width=${bw} height=${230 - y(m.eff)} rx="4" fill="#1F6FB8" /><rect x=${cx + 3} y=${y(m.comm)} width=${bw} height=${230 - y(m.comm)} rx="4" fill="#9CC3E8" />
      <text x=${cx - bw / 2 - 3} y="222" font-size="11" font-weight="700" text-anchor="middle" fill="#FFFFFF">${f0(m.eff)}</text><text x=${cx + bw / 2 + 3} y="222" font-size="11" font-weight="700" text-anchor="middle" fill="#16212C">${f0(m.comm)}</text>
      <text x=${cx} y="252" font-size="12" font-weight="700" text-anchor="middle" fill="#16212C">M${m.n}</text></a>`; })}
    <polyline points=${pts.map(p => p.join(',')).join(' ')} fill="none" stroke="#16212C" stroke-width="2" />
    ${pts.map((p, j) => html`<circle cx=${p[0]} cy=${p[1]} r="5" fill="#F2B84B" stroke="#16212C" stroke-width="2" /><rect x=${p[0] - 20} y=${p[1] - 30} width="40" height="18" rx="4" fill="#FFFFFF" stroke="#E4E8EC" /><text x=${p[0]} y=${p[1] - 17} font-size="11.5" font-weight="700" text-anchor="middle" fill="#16212C">${f1(mods[j].learn)}</text>`)}
  </svg>`;
};

const AiChart = ({ x }) => {
  const v = x.mods.filter(m => m.ai != null); if (!v.length) return html`<p class="empty-state">No coding tasks finished yet.</p>`;
  const Wd = 520, H = 180, y = s => 30 + 112 * (1 - (Math.max(s, 50) - 50) / 50), step = (Wd - 110) / Math.max(1, v.length - 1);
  const pts = v.map((m, j) => [64 + j * step, y(m.ai)]);
  return html`<svg viewBox=${`0 0 ${Wd} ${H}`} width="100%" role="img" aria-label="Share of AI-written code kept unedited, by coding task">
    <rect x="40" y=${y(100)} width=${Wd - 50} height=${y(90) - y(100)} fill="#FBE3E4" opacity=".6" /><text x="44" y="14" font-size="10.5" fill="#A82A32">Shaded: 90%+ watch zone</text>
    ${[50, 75, 100].map(g => html`<line x1="40" x2=${Wd - 10} y1=${y(g)} y2=${y(g)} stroke="#EEF0F3" /><text x="32" y=${y(g) + 4} font-size="11" text-anchor="end" fill="#4F5D6B">${g}%</text>`)}
    <polyline points=${pts.map(p => p.join(',')).join(' ')} fill="none" stroke="#C0453B" stroke-width="2" />
    ${pts.map((p, j) => html`<circle cx=${p[0]} cy=${p[1]} r="4" fill="#C0453B" /><text x=${p[0]} y=${p[1] - 9} font-size="11" text-anchor="middle" fill="#16212C">${v[j].ai}%</text><text x=${p[0]} y=${H - 6} font-size="11" text-anchor="middle" fill="#4F5D6B">M${v[j].n}</text>`)}
  </svg>`;
};

const Scatter = ({ c }) => {
  const [tip, setTip] = useState(null);
  const pts = c.ranked;
  const es = pts.map(x => x.eff), cs = pts.map(x => x.comm);
  const ex = [Math.floor(Math.min(...es) / 5) * 5 - 5, Math.ceil(Math.max(...es) / 5) * 5 + 5], cy = [Math.floor(Math.min(...cs) / 5) * 5 - 5, Math.ceil(Math.max(...cs) / 5) * 5 + 5];
  const X = v => (100 * (v - ex[0])) / (ex[1] - ex[0]), Y = v => 100 - (100 * (v - cy[0])) / (cy[1] - cy[0]);
  const me = [...es].sort((a, b) => a - b)[es.length >> 1], mc = [...cs].sort((a, b) => a - b)[cs.length >> 1];
  const col = x => (x.band === 'Incomplete' ? '#C0453B' : x.status.k === 'ok' || x.status.k === 'done' ? '#1F6FB8' : x.status.k === 'watch' ? '#C98A12' : '#C0453B');
  return html`<div style="display:grid;grid-template-columns:44px minmax(0,1fr);gap:8px">
    <div style="display:flex;align-items:center;justify-content:center"><span class="xs muted" style="transform:rotate(-90deg);white-space:nowrap">Communication ${cy[0]}\u2013${cy[1]} \u2192</span></div>
    <div><div class="scatter" role="img" aria-label="Each learner placed by effectiveness and communication">
      <span style=${`position:absolute;left:${X(me)}%;top:0;bottom:0;width:1px;background:#9AA5B5`}></span><span style=${`position:absolute;top:${Y(mc)}%;left:0;right:0;height:1px;background:#9AA5B5`}></span>
      <span class="q" style="right:12px;top:10px;color:#0A6B4B">Builds and explains well</span><span class="q" style="left:12px;top:10px">Explains well, builds less</span>
      <span class="q" style="right:12px;bottom:10px">Builds well, explains less</span><span class="q" style="left:12px;bottom:10px;color:#A82A32">Needs support</span>
      ${pts.map(x => html`<a class="dot" href=${lp(c.id, x.id)} style=${`left:${X(x.eff)}%;top:${Y(x.comm)}%;color:${col(x)}`} aria-label=${`${x.name}: effectiveness ${f1(x.eff)}, communication ${f1(x.comm)}`}
        onMouseEnter=${() => setTip(x)} onMouseLeave=${() => setTip(null)} onFocus=${() => setTip(x)} onBlur=${() => setTip(null)}></a><span class="nm" style=${`left:${X(x.eff)}%;top:${Y(x.comm)}%`}>${first(x)}</span>`)}
      ${tip && html`<span class="tip" style=${`left:${X(tip.eff)}%;top:${Y(tip.comm)}%`}><b>${tip.name}</b><br />Effectiveness ${f1(tip.eff)} \u00b7 Communication ${f1(tip.comm)}<br />Learnability ${f1(tip.learn)} \u00b7 ${tip.status.label}</span>`}
    </div><div style="display:flex;justify-content:space-between" class="xs muted"><span>${ex[0]}</span><span>Effectiveness \u2192 (lines at the cohort median)</span><span>${ex[1]}</span></div></div></div>`;
};

// ---------- sentences worked out from the data ----------
const modLabel = (c, i) => `M${i + 1} (${c.modules[i].name})`;
const bestWorst = c => {
  const ok = c.modAvg.map((m, i) => ({ ...m, i })).filter(m => m.n >= 3);
  ok.sort((a, b) => b.avg - a.avg);
  return [ok[0], ok[ok.length - 1]];
};
const cohortAnswer = c => {
  const [b, w] = bestWorst(c);
  if (c.status === 'done') {
    const T = c.people.filter(x => x.band === 'Transformed').length, P = c.people.filter(x => x.band === 'Progressed').length;
    return `Finished on ${c.end}: ${T + P} of ${c.people.length} learners Progressed or better (${T} Transformed, ${P} Progressed). Strongest module: ${modLabel(c, b.i)}. Weakest: ${modLabel(c, w.i)}.`;
  }
  const ok = c.people.filter(x => x.status.k === 'ok').length;
  const pace = c.progress >= c.plan ? 'On plan' : c.progress >= c.plan - 3 ? 'Close to plan' : 'Behind plan';
  return `${pace}: ${ok} of ${c.people.length} learners are on track and ${c.people.length - ok} need attention. The cohort is strongest in ${modLabel(c, b.i)} and weakest in ${modLabel(c, w.i)}.`;
};
const learnerAnswer = (c, x) => {
  const n = first(x);
  if (!x.fin.length) return `${n} has not finished a module yet, so there is no score to show. ${x.mods[0].pct}% of the first module is done.`;
  const worst = [...x.fin].sort((a, b) => a.learn - b.learn)[0];
  const lead = x.rank <= 3 ? `${n} is one of the strongest builders in the cohort (rank ${x.rank} of ${x.of})` : x.rank >= x.of - 2 ? `${n} is in the bottom third of the cohort (rank ${x.rank} of ${x.of})` : `${n} sits mid-cohort (rank ${x.rank} of ${x.of})`;
  const pace = c.status === 'done' ? `, and finished the program ${x.band}` : x.progress >= c.plan + 10 ? ' and ahead of schedule' : x.progress < c.plan - 10 ? ' but behind schedule' : '';
  const watch = [];
  if (x.eff - x.comm > 8) watch.push(`explaining lags behind building (communication ${f0(x.comm)} against effectiveness ${f0(x.eff)})`);
  else if (x.comm - x.eff > 5) watch.push(`explaining is ahead of building (communication ${f0(x.comm)} against effectiveness ${f0(x.eff)})`);
  const hot = x.mods.filter(m => m.ai != null && m.ai >= 95);
  if (hot.length) watch.push(`in M${hot[0].n}, ${hot[0].ai === 100 ? 'all' : hot[0].ai + '% of the'} AI-written code was kept unedited`);
  const d = worst.grades && Object.entries(worst.grades).find(([, g]) => g === 'D');
  if (!watch.length) watch.push(`the weakest module is M${worst.n} (${f1(worst.learn)})${d ? ', with a reliability D' : ''}`);
  return `${lead}${pace}. ${watch.length > 1 ? 'Two things to watch: ' : 'One thing to watch: '}${watch.join(', and ')}.`;
};

// ---------- start page ----------
const Start = ({ setRole }) => {
  const go = (r, to) => { setRole(r); location.hash = to; };
  const f = FOCUS;
  return html`<main class="start"><img class="logo" src="media/logo.png" alt="Trumio" width="167" height="40" />
    <div><span class="eyebrow">Internal demo · sample data</span><h1>Trumio Analytics, end to end</h1><p class="lead">The redesigned analytics for client admins and execs: from one portfolio number down to the exact code and interview answer behind it. Every company, program and person here is invented, and every number is worked out from one sample dataset, so all screens agree.</p></div>
    <div class="modes"><section><h2>See it as the L&D head</h2><p class="s">${CLIENT.people.admin.name}, ${CLIENT.people.admin.role} at ${CLIENT.name}. Sees every cohort, every learner and the evidence behind each score.</p><button type="button" class="btn" onClick=${() => go('admin', '#/portfolio')}>Open as L&D head</button></section>
      <section><h2>See it as the exec</h2><p class="s">${CLIENT.people.exec.name}, ${CLIENT.people.exec.role}. Same numbers, fewer menus: the answer first, then one click to any cohort.</p><button type="button" class="btn line" onClick=${() => go('exec', '#/portfolio')}>Open as exec</button></section></div>
    <div><h2 style="font-size:19px;margin-bottom:12px">How to show it (about 10 minutes)</h2><ol class="tour">
      <li><span><b>Overview.</b> Read only the dark answer box and the four numbers. That is the exec briefing. <a href="#/portfolio" onClick=${() => setRole('admin')}>Open</a></span></li>
      <li><span><b>${COHORTS[0].cohort}.</b> The scatter shows who builds well and who explains well; "Needs attention" lists three names with why, since when and what to do. <a href="#/cohort/orion">Open</a></span></li>
      <li><span><b>Module heatmap and Learners.</b> Spot the weak module at a glance; search, filter, sort and export the table. <a href="#/cohort/orion/learners">Open</a></span></li>
      <li><span><b>${f.name}.</b> One learner: answer, numbers, module chart, every number by module, AI habits, evidence-linked strengths and gaps. <a href=${lp('orion', f.id)}>Open</a></span></li>
      <li><span><b>Module 5.</b> The full sum behind one score, signal by signal, with weights and points. <a href=${mp('orion', f.id, 5)}>Open</a></span></li>
      <li><span><b>Evidence.</b> The coding submission (each test scenario, labelled as AI-judged) and the interview report (how the score is made, concepts weakest first). <a href=${mp('orion', f.id, 5) + '/code'}>Coding</a> · <a href=${mp('orion', f.id, 5) + '/interview'}>Interview</a></span></li>
      <li><span><b>Phase 2 preview.</b> The same learner on skill levels against a target role. <a href=${lp('orion', f.id) + '/next'}>Open</a></span></li></ol></div>
    <p class="private"><b>Sample data only.</b> Nothing here comes from a real client or learner. Scoring weights are illustrative. Nothing you click is saved or sent, apart from your chosen view, which stays in this browser.</p></main>`;
};

// ---------- 0 · portfolio ----------
const Portfolio = ({ role }) => {
  const act = COHORTS.filter(c => c.status === 'active'), done = COHORTS.filter(c => c.status === 'done');
  const all = COHORTS.flatMap(c => c.people), ranked = COHORTS.flatMap(c => c.ranked);
  const a = act[0], d = done[0];
  const ok = a.people.filter(x => x.status.k === 'ok').length;
  const prog = d.people.filter(x => x.band !== 'Incomplete').length;
  const T = d.people.filter(x => x.band === 'Transformed').length, P = d.people.filter(x => x.band === 'Progressed').length, Inc = d.people.length - T - P;
  const lean = a.people.filter(x => x.aiLast3 != null && x.aiLast3 >= 90);
  const pace = a.progress >= a.plan - 3 ? 'broadly on plan' : 'behind plan';
  const avg = Math.round(mean(ranked.map(x => x.learn))), lo = Math.round(Math.min(...ranked.map(x => x.learn))), hi = Math.round(Math.max(...ranked.map(x => x.learn)));
  const hello = CLIENT.people[role].name.split(' ')[0], hr = new Date().getHours(), part = hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening';
  return html`<div class="page">
    <${PageHead} eyebrow="Overview" title=${`Good ${part}, ${hello}`} sub=${`Upskilling at ${CLIENT.name}`}><span class="live">Live · updated ${CLIENT.updated}</span><span class="demo-pill">Demo data</span></${PageHead}>
    <${Answer} text=${`Your upskilling is ${pace}. ${a.cohort} has ${ok} of ${a.people.length} learners on track, and ${d.cohort} finished with ${prog} of ${d.people.length} Progressed or better.`}
      watch=${lean.length ? `Watch: ${plural(lean.length, 'learner')} in ${a.cohort} ${lean.length === 1 ? 'is' : 'are'} keeping 90% or more of AI-written code unedited on recent tasks.` : ''} />
    <section class="grid g4" aria-label="Headline numbers">
      <${Kpi} label="People upskilling" value=${all.length} sub=${`${a.people.length} in progress · ${d.people.length} completed`} href=${role === 'admin' ? '#/cohort/orion/learners' : '#/cohort/orion'} />
      <${Kpi} label="On track, active cohort" value=${ok} unit=${'of ' + a.people.length} sub=${`${a.people.length - ok} need attention`} info="status" href="#/cohort/orion" />
      <${Kpi} label="Completed, Progressed or better" value=${prog} unit=${'of ' + d.people.length} sub=${`${T} Transformed · ${P} Progressed · ${Inc} Incomplete`} href="#/cohort/lyra" />
      <${Kpi} label="Average learnability" value=${avg} unit="/100" sub=${`Range ${lo}\u2013${hi} across ${ranked.length} ranked learners`} info="learn" left=${false} />
    </section>
    <section><div class="hd" style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px;margin-bottom:12px"><h2>Cohorts</h2><span class="xs muted">Cohorts are not ranked against each other: they run different programs.</span></div>
      <div class="grid g2">${COHORTS.map(c => html`<${CohortCard} c=${c} />`)}</div></section>
    <section class="card"><div class="hd"><h2>Risks across cohorts</h2></div><div class="tbl-wrap"><table><tbody>
      ${lean.length > 0 && html`<tr class="click" onClick=${() => (location.hash = '#/cohort/orion')}><td>${plural(lean.length, 'learner')} kept 90%+ of AI code unedited, on average, over their last three coding tasks</td><td class="muted">${a.cohort}</td><td><a href="#/cohort/orion">Review</a></td></tr>`}
      ${a.people.filter(x => x.status.k === 'behind').map(x => html`<tr class="click" onClick=${() => (location.hash = lp(a.id, x.id))}><td>${x.status.why}</td><td class="muted">${a.cohort}</td><td><a href=${lp(a.id, x.id)}>${first(x)}</a></td></tr>`)}
      <tr class="click" onClick=${() => (location.hash = '#/cohort/orion')}><td>${modLabel(a, bestWorst(a)[1].i)} is the weakest module so far</td><td class="muted">${a.cohort}</td><td><a href="#/cohort/orion">See heatmap</a></td></tr>
      ${Inc > 0 && html`<tr class="click" onClick=${() => (location.hash = '#/reports')}><td>${plural(Inc, 'learner')} finished Incomplete; a follow-up plan is in the exit report</td><td class="muted">${d.cohort}</td><td><a href="#/reports">Exit report</a></td></tr>`}
    </tbody></table></div></section>
    <p class="note">Every number opens its explanation. Learnability runs 0\u2013100; cards show whole numbers, tables one decimal.</p></div>`;
};

const DotStrip = ({ c }) => {
  const vals = c.ranked.map(x => x.learn), lo = 50, hi = 85, X = v => (100 * (v - lo)) / (hi - lo);
  return html`<div><div style="display:flex;justify-content:space-between" class="xs"><span class="muted">Learnability, every ranked learner</span><span>median <b>${f0(c.learnMedian)}</b> · range ${f0(Math.min(...vals))}\u2013${f0(Math.max(...vals))}</span></div>
    <div role="img" aria-label=${`${vals.length} learners between ${f0(Math.min(...vals))} and ${f0(Math.max(...vals))}`} style="position:relative;height:28px;margin-top:6px;background:linear-gradient(#E4E8EC,#E4E8EC) center/100% 1px no-repeat">
      ${c.ranked.map(x => html`<span title=${`${x.name}: ${f1(x.learn)}`} style=${`position:absolute;left:${X(x.learn)}%;top:7px;width:13px;height:13px;margin-left:-6px;border-radius:50%;opacity:.9;background:${x.status.k === 'behind' || x.band === 'Incomplete' ? '#C0453B' : x.status.k === 'watch' ? '#C98A12' : '#1F6FB8'}`}></span>`)}</div>
    <div style="display:flex;justify-content:space-between" class="xxs muted"><span>50</span><span>60</span><span>70</span><span>80</span></div></div>`;
};

const CohortCard = ({ c }) => {
  const live = c.status === 'active';
  const ok = c.people.filter(x => x.status.k === 'ok').length;
  const T = c.people.filter(x => x.band === 'Transformed').length, P = c.people.filter(x => x.band === 'Progressed').length, Inc = c.people.length - T - P;
  const unranked = c.people.length - c.ranked.length;
  const risk = live ? (() => { const l = c.people.filter(x => x.aiLast3 != null && x.aiLast3 >= 90).length; return l ? `keeping AI code unedited is rising for ${plural(l, 'learner')}.` : 'none flagged.'; })() : `${plural(Inc, 'learner')} finished Incomplete; a follow-up plan is in their exit report.`;
  return html`<article class="card" style="display:flex;flex-direction:column;gap:16px">
    <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start"><div style="min-width:0"><h3 style="font-size:20px">${c.cohort}</h3><span class="xs muted">${c.program} · ${plural(c.people.length, 'learner')}</span></div>${live ? html`<${Tag} tone="good">Week ${c.week} of ${c.weeks}</${Tag}>` : html`<${Tag} tone="info">Completed ${c.end.slice(0, -5)}</${Tag}>`}</div>
    ${live ? html`<div><div style="display:flex;justify-content:space-between" class="xs"><span class="muted">Program progress</span><span><b>${c.progress}%</b> <span class="muted">(plan ${c.plan}%)</span></span></div><div style="height:8px;background:#E9ECF0;border-radius:4px;margin-top:6px;position:relative"><div style=${`width:${c.progress}%;height:8px;background:#1F6FB8;border-radius:4px`}></div><span title="Plan" style=${`position:absolute;left:${c.plan}%;top:-3px;width:2px;height:14px;background:#16212C`}></span></div></div>`
      : html`<div><div style="display:flex;justify-content:space-between" class="xs"><span class="muted">Exit outcome</span><b>${T + P} of ${c.people.length} Progressed or better</b></div><div style="display:flex;height:8px;border-radius:4px;overflow:hidden;margin-top:6px"><span style=${`width:${pct(T, c.people.length)}%;background:#1F6FB8`}></span><span style=${`width:${pct(P, c.people.length)}%;background:#9CC3E8`}></span><span style=${`width:${pct(Inc, c.people.length)}%;background:#F2B84B`}></span></div><div class="legend" style="margin-top:6px"><span><i style="background:#1F6FB8"></i>Transformed ${T}</span><span><i style="background:#9CC3E8"></i>Progressed ${P}</span><span><i style="background:#F2B84B"></i>Incomplete ${Inc}</span></div></div>`}
    <${DotStrip} c=${c} />
    ${live && html`<div class="acts"><${Tag} tone="good">${ok} on track</${Tag}><${Tag} tone="warn">${c.people.length - ok} need attention</${Tag}>${unranked > 0 && html`<${Tag} tone="calm">${unranked} not ranked yet</${Tag}>`}</div>`}
    <p class="s" style="background:#FFF8EB;border-radius:8px;padding:10px 12px"><b>Biggest risk:</b> ${risk}</p>
    <a class="btn" style="align-self:flex-start" href=${'#/cohort/' + c.id}>Open cohort</a></article>`;
};

// ---------- 1 · cohort ----------
const Cohort = ({ c, role }) => {
  const live = c.status === 'active';
  const need = c.people.filter(x => x.status.k === 'behind' || x.status.k === 'watch');
  const ok = c.people.filter(x => x.status.k === 'ok').length;
  const active = c.people.filter(x => x.idle < 5).length;
  const hours = c.people.reduce((t, x) => t + x.hours, 0);
  const T = c.people.filter(x => x.band === 'Transformed').length, P = c.people.filter(x => x.band === 'Progressed').length;
  return html`<div class="page"><${Crumbs} items=${[['Overview', '#/portfolio'], [c.cohort]]} />
    <${PageHead} eyebrow=${live ? 'Cohort · in progress' : 'Cohort · completed'} title=${c.cohort} sub=${`${c.program} · ${live ? `week ${c.week} of ${c.weeks}` : `${c.start} to ${c.end}`} · ${plural(c.people.length, 'learner')}${live ? ` · ends ${c.end}` : ''}`}>
      ${live && html`<span class="live">Live · updated 12:40</span>`}${role === 'admin' && html`<a class="btn line" href=${`#/cohort/${c.id}/learners`}>All learners</a>`}<a class="btn" href="#/reports">${live ? 'Progress report' : 'Exit reports'}</a></${PageHead}>
    <${Answer} text=${cohortAnswer(c)} />
    <section class="grid g4" aria-label="Headline numbers">
      ${live ? html`<${Kpi} label="Program progress" value=${c.progress + '%'} sub=${`Plan for week ${c.week}: ${c.plan}%`} info="progress" />` : html`<${Kpi} label="Progressed or better" value=${T + P} unit=${'of ' + c.people.length} sub=${`${T} Transformed`} />`}
      <${Kpi} label="Learnability" value=${f0(c.learnMedian)} unit="median" sub=${`Range ${f0(Math.min(...c.ranked.map(x => x.learn)))}\u2013${f0(Math.max(...c.ranked.map(x => x.learn)))} · ${c.ranked.length} ranked`} info="learn" />
      ${live ? html`<${Kpi} label="On track" value=${ok} unit=${'of ' + c.people.length} sub=${`${c.people.filter(x => x.status.k === 'behind').length} behind · ${c.people.filter(x => x.status.k === 'watch').length} on watch`} info="status" />` : html`<${Kpi} label="Modules" value=${c.modules.length} sub="All finished by every learner" />`}
      <${Kpi} label=${live ? 'Active this week' : 'Hands-on time'} value=${live ? active : hours} unit=${live ? 'of ' + c.people.length : 'hours'} sub=${live ? `${hours} hours hands-on in total` : `About ${Math.round(hours / c.people.length)} hours per learner`} />
    </section>
    ${live && html`<section class="card"><div class="hd"><h2>Needs attention · ${need.length}</h2><span class="xs muted">Each row says why, since when and what to do</span></div>
      ${need.map(x => html`<a class="att" href=${lp(c.id, x.id)}><b>${x.name}</b><span class="why">${x.status.why}</span><span><${Tag} tone=${x.status.tone}>Since ${x.status.since}</${Tag}></span><span class="todo s muted">${x.status.todo}</span></a>`)}</section>`}
    <section class="card"><div class="hd"><h2>Builds versus explains</h2><span class="xs muted">Effectiveness (what they build) against communication (how they explain). Hover or tab to a dot; click to open.</span></div>
      <${Scatter} c=${c} />${c.people.length > c.ranked.length && html`<p class="note" style="margin-top:8px">Not on the chart: ${c.people.filter(x => x.learn == null).map(x => x.name).join(', ')} (not ranked yet, no module finished).</p>`}</section>
    <${Heatmap} c=${c} /></div>`;
};

const Heatmap = ({ c }) => {
  const cols = `170px repeat(${c.modules.length}, minmax(56px, 1fr))`;
  const rows = [...c.ranked, ...c.people.filter(x => x.learn == null)];
  return html`<section class="card"><div class="hd"><h2>Module heatmap</h2><div class="legend"><span><i style="background:#1F6FB8"></i>75+</span><span><i style="background:#6FA8DC"></i>70\u201374</span><span><i style="background:#BBD6EF"></i>65\u201369</span><span><i style="background:#F6D9A8"></i>60\u201364</span><span><i style="background:#F2B8A8"></i>under 60</span><span><i style="background:#EEF0F3"></i>in progress (% done)</span></div></div>
    <div class="tbl-wrap"><div class="heat" style=${`grid-template-columns:${cols}`} role="table" aria-label="Module learnability by learner">
      <span></span>${c.modules.map((m, i) => html`<span class="hd" title=${m.name}>M${i + 1}</span>`)}
      ${rows.map(x => html`<a class="nm" href=${lp(c.id, x.id)} style=${x.focus ? 'font-weight:800' : ''}>${x.name}</a>${x.mods.map(m => (m.done ? html`<a class="c num" href=${mp(c.id, x.id, m.n)} style=${`background:${heat(m.learn)};color:${heatInk(m.learn)}`} aria-label=${`${x.name}, M${m.n}: ${f1(m.learn)}`}>${f0(m.learn)}</a>` : html`<a class="c wip num" href=${mp(c.id, x.id, m.n)} aria-label=${`${x.name}, M${m.n}: ${m.pct}% done`}>${m.pct}%</a>`))}`)}
      <span class="xs muted" style="align-self:center;font-weight:700">Cohort average</span>${c.modAvg.map(m => html`<span class="xs num" style="text-align:center;color:var(--body)">${m.avg == null ? '\u2014' : f1(m.avg)}<br /><span class="xxs muted">n = ${m.n}</span></span>`)}
    </div></div><p class="note" style="margin-top:10px">A module score appears when every activity in it is done. Click any cell to open that module for that learner.</p></section>`;
};

// ---------- 1b · learners ----------
const COLS = [['rank', '#'], ['name', 'Learner'], ['status', 'Status', 'status'], ['progress', 'Progress', 'progress'], ['learn', 'Learnability', 'learn'], ['eff', 'Effectiveness', 'eff'], ['comm', 'Communication', 'comm'], ['trend', 'Trend'], ['seen', 'Last active'], ['flag', 'Flag']];
const Learners = ({ c }) => {
  const [q, setQ] = useState(''), [only, setOnly] = useState('all'), [sort, setSort] = useState(['learn', -1]);
  const sv = (x, k) => ({ rank: x.rank || 99, name: x.name, status: ['behind', 'watch', 'ok', 'done'].indexOf(x.status.k), progress: x.progress, done: x.fin.length, learn: x.learn ?? -1, eff: x.eff ?? -1, comm: x.comm ?? -1, seen: x.idle }[k]);
  const filters = [['all', `All ${c.people.length}`], ['ok', `On track ${c.people.filter(x => x.status.k === 'ok').length}`], ['need', `Needs attention ${c.people.filter(x => ['behind', 'watch'].includes(x.status.k)).length}`], ['unranked', `Not ranked yet ${c.people.filter(x => x.learn == null).length}`]];
  let rows = c.people.filter(x => x.name.toLowerCase().includes(q.trim().toLowerCase()));
  if (only === 'ok') rows = rows.filter(x => x.status.k === 'ok'); if (only === 'need') rows = rows.filter(x => ['behind', 'watch'].includes(x.status.k)); if (only === 'unranked') rows = rows.filter(x => x.learn == null);
  rows = [...rows].sort((a, b) => { const A = sv(a, sort[0]), B = sv(b, sort[0]); return (A < B ? -1 : A > B ? 1 : 0) * sort[1]; });
  const click = k => { if (['trend', 'flag'].includes(k)) return; setSort(sort[0] === k ? [k, -sort[1]] : [k, ['name', 'rank', 'seen', 'status'].includes(k) ? 1 : -1]); };
  const live = c.status === 'active';
  return html`<div class="page"><${Crumbs} items=${[['Overview', '#/portfolio'], [c.cohort, '#/cohort/' + c.id], ['Learners']]} />
    <${PageHead} eyebrow="Learners" title=${`${c.cohort} learners`} sub=${`${plural(c.people.length, 'learner')}. Ranked only within this cohort, because everyone here runs the same program.`}><span class="demo-pill">Demo data</span></${PageHead}>
    <section class="acts" aria-label="Filter and sort">
      <label class="sr" for="q">Search a learner</label><input id="q" class="field" type="search" placeholder="Search a learner" value=${q} onInput=${e => setQ(e.target.value)} />
      ${filters.map(([k, t]) => html`<button type="button" class=${'chip' + (only === k ? ' on' : '')} aria-pressed=${only === k} onClick=${() => setOnly(k)}>${t}</button>`)}
      <span style="flex:1"></span>
      <button type="button" class="btn line" onClick=${() => { download(`${c.cohort.toLowerCase().replace(/\s+/g, '-')}-learners.csv`, learnersCsv(c)); toast('CSV downloaded'); }}>Export CSV</button></section>
    <section class="card tight"><div class="tbl-wrap"><table class="tl" style="min-width:980px"><thead><tr>
      ${COLS.map(([k, t, info]) => html`<th scope="col" aria-sort=${sort[0] === k ? (sort[1] > 0 ? 'ascending' : 'descending') : 'none'}>${['trend', 'flag'].includes(k) ? t : html`<button type="button" onClick=${() => click(k)}>${t}${sort[0] === k ? (sort[1] > 0 ? ' \u2191' : ' \u2193') : ''}</button>`}${info && html` <${Info} k=${info} left=${true} />`}</th>`)}</tr></thead>
      <tbody>${rows.map(x => html`<tr class="click" onClick=${e => { if (!e.target.closest('a')) location.hash = lp(c.id, x.id); }}>
        <td class="muted num">${x.rank || '\u2014'}</td><td><a href=${lp(c.id, x.id)} style=${x.focus ? 'font-weight:700' : ''}>${x.name}</a><div class="xxs muted">${x.role}, ${plural(x.years, 'year')}</div></td>
        <td><${Tag} tone=${x.status.tone}>${x.band || x.status.label}</${Tag}></td>
        <td><span class="cellbar"><${Bar} v=${x.progress} /><span class="num">${x.progress}%</span></span><div class="xxs muted">${x.fin.length} of ${c.modules.length} modules</div></td>
        <td class="num" style="font-weight:700">${x.learn == null ? html`<span class="muted" style="font-weight:500">Not ranked yet</span>` : f1(x.learn)}</td>
        <td class="num">${f1(x.eff)}</td><td class="num">${f1(x.comm)}</td><td>${trend(x)}</td><td class="muted s" style="white-space:nowrap">${x.lastSeen}</td>
        <td class="xs" style="color:var(--warn)" title=${x.status.why || ''}>${live && x.status.short ? x.status.short : x.aiLast3 >= 90 ? `${Math.round(x.aiLast3)}% AI code kept` : html`<span class="muted">\u2014</span>`}</td></tr>`)}
        ${rows.length === 0 && html`<tr><td colspan="10" class="empty-state">No learner matches. <button type="button" class="link" style="border:0;background:none;color:var(--blue);font-weight:600" onClick=${() => { setQ(''); setOnly('all'); }}>Clear filters</button></td></tr>`}</tbody></table></div></section>
    <section class="grid g3">
      <div class="card s"><h3>How the columns relate</h3><p class="muted" style="margin-top:6px">Learnability = ${W.learn.eff * 100}% effectiveness + ${W.learn.comm * 100}% communication, for every finished module, then averaged. Each row's three numbers check out against each other.</p></div>
      <div class="card s"><h3>Who counts in the average</h3><p class="muted" style="margin-top:6px">The cohort average of ${f1(c.learnAvg)} uses the ${c.ranked.length} ranked learners. Anyone without a finished module is listed, not hidden, and joins the ranking once they finish one.</p></div>
      <div class="card s"><h3>Status rules</h3><p class="muted" style="margin-top:6px">${TERMS.status[3]}</p></div></section></div>`;
};

// ---------- 2 · learner ----------
const Learner = ({ c, x }) => {
  const n = first(x);
  if (!x.fin.length) return html`<div class="page"><${Crumbs} items=${[['Overview', '#/portfolio'], [c.cohort, '#/cohort/' + c.id], [x.name]]} />
    <${PageHead} eyebrow="Learner" title=${x.name} sub=${`${x.role}, ${plural(x.years, 'year')} · ${c.cohort} · not ranked yet`}><${Tag} tone=${x.status.tone}>${x.status.label}</${Tag}></${PageHead}>
    <${Answer} text=${learnerAnswer(c, x)} />
    <section class="grid g4"><${Kpi} label="Progress" value=${x.progress + '%'} sub=${`${x.acts} of ${x.totalActs} activities`} info="progress" /><${Kpi} label="Learnability" value="\u2014" sub="Appears after the first finished module" info="learn" /><${Kpi} label="Last active" value=${x.lastSeen.split(',')[0]} sub=${x.status.why || ''} /></section>
    <section class="card"><div class="hd"><h2>Where ${n} is</h2></div><div class="tbl-wrap"><table><tbody>${x.mods.slice(0, 3).map(m => html`<tr class="click" onClick=${() => (location.hash = mp(c.id, x.id, m.n))}><td><a href=${mp(c.id, x.id, m.n)}>M${m.n} · ${m.name}</a></td><td><span class="cellbar"><${Bar} v=${m.pct} wide=${true} />${m.pct}% done</span></td></tr>`)}</tbody></table></div></section>
    <section class="card"><div class="hd"><h2>What a manager can do this week</h2></div><ol style="list-style:decimal;padding-left:20px" class="s"><li>${x.status.todo || 'Check in with them.'}</li><li>Agree a date to finish M1, and block two hours a week for it.</li></ol></section></div>`;

  const worst = [...x.fin].sort((a, b) => a.learn - b.learn)[0], best = [...x.fin].sort((a, b) => b.learn - a.learn)[0];
  const mainA = x.fin.find(m => m.grades.main === 'A') || best;
  const bestConc = c2 => [...c2.conc].sort((a, b) => b.well / b.n - a.well / a.n)[0];
  const worstConc = c2 => [...c2.conc].sort((a, b) => (a.well - a.missed) / a.n - (b.well - b.missed) / b.n)[0];
  const strongMod = [...x.fin].sort((a, b) => b.tech - a.tech)[0];
  const sc = bestConc(strongMod), wc = worstConc(worst);
  const cm = x.mods.filter(m => m.ai != null), hot = cm.filter(m => m.ai >= 95);
  const commBest = [...c.ranked].sort((a, b) => b.comm - a.comm)[0];
  const todo = [];
  if (hot.length) todo.push(`Ask ${n} to walk you through the M${hot[0].n} code for 10 minutes, without the AI assistant open.`);
  if (x.eff - x.comm > 8 && commBest && commBest.id !== x.id) todo.push(`Pair ${n} with ${commBest.name} (the cohort's clearest explainer) for the next interview practice.`);
  if (worst.grades.rel === 'D' || worst.grades.rel === 'C') todo.push(`Review failure handling with ${n}: reliability was graded ${worst.grades.rel} in M${worst.n}.`);
  todo.push(c.status === 'done' ? `Use the exit report's follow-up plan in ${n}'s next one-to-one.` : x.progress >= c.plan + 10 ? 'No schedule action needed: ahead of plan.' : x.progress < c.plan - 10 ? 'Agree a catch-up plan for the next two weeks.' : 'No schedule action needed: on plan.');
  return html`<div class="page"><${Crumbs} items=${[['Overview', '#/portfolio'], [c.cohort, '#/cohort/' + c.id], ['Learners', `#/cohort/${c.id}/learners`], [x.name]]} />
    <${PageHead} eyebrow="Learner" title=${x.name} sub=${`${x.role}, ${plural(x.years, 'year')} · ${c.cohort} · rank ${x.rank} of ${x.of} in this cohort`}>
      <${Tag} tone=${x.status.tone}>${x.band || x.status.label}</${Tag}><a class="btn line" href=${lp(c.id, x.id) + '/next'}>Phase 2 view</a><button type="button" class="btn" onClick=${() => window.print()}>Print profile</button></${PageHead}>
    <${Answer} text=${learnerAnswer(c, x)} />
    <section class="grid g4" aria-label="Headline numbers" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr))">
      <${Kpi} label="Learnability" value=${f1(x.learn)} sub=${`Cohort median ${f1(c.learnMedian)}`} info="learn" />
      <${Kpi} label="Effectiveness" value=${f1(x.eff)} sub=${`What ${n} builds · ${W.learn.eff * 100}% of learnability`} info="eff" />
      <${Kpi} label="Communication" value=${f1(x.comm)} sub=${`How ${n} explains · ${W.learn.comm * 100}% of learnability`} info="comm" />
      <${Kpi} label="Progress" value=${x.progress + '%'} sub=${`${x.acts} of ${x.totalActs} activities · ${x.fin.length} of ${c.modules.length} modules`} info="progress" left=${true} />
      <${Kpi} label="Hands-on time" value=${x.hours} unit="h" sub=${`Last active ${x.lastSeen.toLowerCase()}`} />
    </section>
    <section class="card"><div class="hd"><h2>Module by module</h2><div class="legend"><span><i style="background:#1F6FB8"></i>Effectiveness</span><span><i style="background:#9CC3E8"></i>Communication</span><span><i style="background:#F2B84B;border-radius:50%;box-shadow:0 0 0 2px #16212C"></i>Learnability</span></div></div>
      <${ModuleChart} x=${x} /><p class="note">Only finished modules are scored.${x.mods.some(m => !m.done) ? ` In progress: ${x.mods.filter(m => !m.done).map(m => `M${m.n} ${m.pct}%`).join(', ')}.` : ''} Click a module to open it.</p></section>
    <section class="card"><div class="hd"><h2>Every number, by module</h2><span class="xs muted">R reliability · M maintainability · S security · AI code kept is <${Src} k="m" />, the rest <${Src} k="j" /></span></div><div class="tbl-wrap"><table class="tm" style="min-width:980px"><thead><tr><th>Module</th><th>Learnability</th><th>Effectiveness</th><th>Communication</th><th>Interview tech / comm</th><th>AI code kept unedited</th><th>Code quality</th></tr></thead>
      <tbody>${x.fin.map(m => html`<tr class="click" onClick=${e => { if (!e.target.closest('a')) location.hash = mp(c.id, x.id, m.n); }}><td><a href=${mp(c.id, x.id, m.n)}>M${m.n} · ${m.name}</a></td><td class="num" style="font-weight:700">${f1(m.learn)}</td><td class="num">${f1(m.eff)}</td><td class="num">${f1(m.comm)}</td><td class="num"><a href=${mp(c.id, x.id, m.n) + '/interview'}>${f0(m.tech)} / ${f0(m.comm)}</a></td><td class="num" style=${m.ai >= 95 ? 'color:var(--bad);font-weight:700' : ''}>${m.ai}%</td><td><span class="acts" style="gap:4px"><${Grade} g=${m.grades.rel} label="Reliability" /><${Grade} g=${m.grades.main} label="Maintainability" /><${Grade} g=${m.grades.sec} label="Security" /></span></td></tr>`)}</tbody></table></div>
      <p class="note" style="margin-top:8px">Low grades show here, not averaged away. Effectiveness comes from code; the interview technical score is a separate lens, so the two can differ.</p></section>
    <section class="grid g2">
      <div class="card" style="display:flex;flex-direction:column;gap:10px"><div class="hd" style="margin:0"><h2>How ${n} uses AI</h2><${Src} k="m" /></div><p class="s muted">Share of AI-written code ${n} kept without editing, per coding task. Rising past 90% is a signal to ask for a walkthrough of the code.</p><${AiChart} x=${x} />
        <p class="xs muted">Prompt quality, out of 5: ${x.fin.map(m => `M${m.n} ${m.promptQ.toFixed(1)}`).join(' · ')} <${Src} k="j" /></p></div>
      <div class="card" style="display:flex;flex-direction:column;gap:10px"><div class="hd" style="margin:0"><h2>Strengths and gaps</h2><${Src} k="w" /></div>
        <b class="s" style="color:var(--good)">Strengths</b>
        <a class="ev plus" href=${mp(c.id, x.id, mainA.n) + '/code'}>${mainA.grades.main === 'A' ? `Clean, maintainable code: M${mainA.n} rated A on maintainability.` : `Best module: M${mainA.n} (${f1(mainA.learn)}).`} <span>See code \u2192</span></a>
        <a class="ev plus" href=${mp(c.id, x.id, strongMod.n) + '/interview'}>Answers well on ${sc.name.toLowerCase()}: ${sc.well} of ${sc.n} questions answered well (M${strongMod.n} interview). <span>See answers \u2192</span></a>
        <b class="s" style="color:var(--bad)">Gaps</b>
        <a class="ev minus" href=${mp(c.id, x.id, worst.n) + '/interview'}>${wc.name}: ${wc.partial + wc.missed} of ${wc.n} answers partial or missed (M${worst.n}). <span>See answers \u2192</span></a>
        <a class="ev minus" href=${mp(c.id, x.id, worst.n) + '/code'}>${worst.total - worst.passed} of ${worst.total} test scenarios judged not handled in M${worst.n}${worst.grades.rel === 'D' ? ', reliability D' : ''}. <span>See scenarios \u2192</span></a>
        <p class="xxs muted">Every line links to the evidence it was written from.</p></div></section>
    <section class="card"><div class="hd"><h2>What a manager can do this week</h2><${Src} k="w" /></div><ol style="list-style:decimal;padding-left:20px;display:flex;flex-direction:column;gap:6px" class="s">${todo.map(t => html`<li>${t}</li>`)}</ol><p class="note" style="margin-top:8px">Suggestions are written from the numbers above. They are prompts for a conversation, not verdicts.</p></section></div>`;
};

// ---------- 3 · module ----------
const Module = ({ c, x, m }) => {
  const mod = c.modules[m.i], base = mp(c.id, x.id, m.n), avg = c.modAvg[m.i];
  const prev = m.n > 1 ? mp(c.id, x.id, m.n - 1) : null, next = m.n < c.modules.length ? mp(c.id, x.id, m.n + 1) : null;
  const crumbs = html`<${Crumbs} items=${[['Overview', '#/portfolio'], [c.cohort, '#/cohort/' + c.id], [x.name, lp(c.id, x.id)], ['M' + m.n]]} />`;
  const nav = html`${prev && html`<a class="btn line sm" href=${prev}>\u2190 M${m.n - 1}</a>`}${next && html`<a class="btn line sm" href=${next}>M${m.n + 1} \u2192</a>`}`;
  const acts = [['Reading', mod.concepts[0]], ['Reading', mod.concepts[1]], ['Reading', mod.concepts[3]], ['Video', `${mod.concepts[2]}, step by step`], ['Video', `Debugging: ${mod.concepts[4].toLowerCase()}`], ['Quiz', `${mod.name} check`], ['Coding task', mod.name], ['Interview', `${mod.name} interview`]];
  if (!m.done) {
    const k = Math.round(acts.length * m.pct / 100);
    return html`<div class="page">${crumbs}<${PageHead} eyebrow="Module · in progress" title=${`M${m.n} · ${m.name}`} sub=${`${x.name} · ${m.pct}% done`}>${nav}</${PageHead}>
      <section class="card"><div class="hd"><h2>No score yet</h2></div><p class="s">A module is scored once every activity in it is done. ${first(x)} has finished ${k} of ${acts.length} activities.${m.ai != null ? ` The coding task is done: ${m.ai}% of AI code was kept unedited.` : ''}</p>
        <div class="cellbar" style="margin-top:12px"><${Bar} v=${m.pct} wide=${true} /><b>${m.pct}%</b></div></section>
      <section class="card tight"><div class="tbl-wrap"><table><thead><tr><th>Type</th><th>Activity</th><th>Status</th></tr></thead><tbody>${acts.map((a, j) => html`<tr><td class="muted">${a[0]}</td><td>${a[1]}</td><td>${j < k ? html`<${Tag} tone="good">Done</${Tag}>` : html`<${Tag} tone="calm">Not started</${Tag}>`}</td></tr>`)}</tbody></table></div></section></div>`;
  }
  const mine = x.fin.map(f => f.learn), lowest = Math.min(...mine) === m.learn, highest = Math.max(...mine) === m.learn;
  const vsCo = avg.avg == null ? '' : m.learn >= avg.avg ? 'above' : 'below';
  const lowG = Object.entries(m.grades).filter(([, g]) => g === 'D' || g === 'C');
  const text = `${lowest ? `${first(x)}'s weakest finished module` : highest ? `${first(x)}'s strongest finished module` : `A middle module for ${first(x)}`}, ${vsCo} the cohort average for M${m.n}. ${lowG.length ? `The code ${m.grades.sec === 'A' ? 'is secure, but ' : ''}${lowG.map(([k, g]) => `${{ rel: 'reliability', main: 'maintainability', sec: 'security' }[k]} was graded ${g}`).join(' and ')}.` : 'No code quality grade below B.'}`;
  const rows = W.eff.map(([k, t, w, s]) => ({ k, t, w, s, v: m.sig[k], shown: k === 'scen' ? `${m.passed} of ${m.total}` : k === 'tasks' ? `${m.tasksDone} of ${m.tasks}` : ['rel', 'main', 'sec'].includes(k) ? `grade ${m.grades[k]}` : `rated ${m.sig[k]}` }));
  return html`<div class="page">${crumbs}
    <${PageHead} eyebrow="Module" title=${`M${m.n} · ${m.name}`} sub=${`${x.name} · ${plural(acts.length, 'activity', 'activities')} · ${Math.floor(m.minutes / 60)} h ${m.minutes % 60} min hands-on`}>${nav}</${PageHead}>
    <${Answer} text=${text} />
    <section class="card"><div class="hd"><h2>How ${f1(m.learn)} is made</h2><a href="#/scores" class="s">Full scoring guide</a></div>
      <div class="eq"><div class="blk" style="background:#1B1F4B;color:#FFF"><span style="color:#9EE7EE">Learnability</span><b class="num">${f1(m.learn)}</b></div><span class="op">=</span>
        <div class="blk" style="background:#E5F0F9"><span style="color:#00528F">${W.learn.eff * 100}% \u00d7 Effectiveness</span><b class="num">${f1(m.eff)}</b></div><span class="op">+</span>
        <div class="blk" style="background:#F0F6FC"><span style="color:#00528F">${W.learn.comm * 100}% \u00d7 Communication</span><b class="num">${f1(m.comm)}</b></div>
        <span class="s muted" style="max-width:300px">${W.learn.eff} \u00d7 ${f1(m.eff)} + ${W.learn.comm} \u00d7 ${f1(m.comm)} = ${f1(m.learn)}</span></div>
      <div class="grid g3" style="margin-top:16px"><div class="box"><b>vs ${first(x)}'s other modules</b>${lowest ? 'Lowest' : highest ? 'Highest' : 'In the middle'} of ${x.fin.length} (range ${f1(Math.min(...mine))} to ${f1(Math.max(...mine))})</div>
        <div class="box"><b>vs the cohort on M${m.n}</b>${vsCo === 'above' ? 'Above' : 'Below'} the average of ${f1(avg.avg)} (${avg.n} learners, ${f1(avg.min)} to ${f1(avg.max)})</div>
        <div class="box"><b>Where communication comes from</b>The M${m.n} interview's communication score (${f1(m.comm)})</div></div></section>
    <section class="card"><div class="hd"><h2>Effectiveness ${f1(m.eff)}, signal by signal</h2><span class="xs muted">Each signal is scored 0 to 100, then weighted. The points add up to ${f1(m.eff)}.</span></div>
      <div class="tbl-wrap"><table style="min-width:780px"><thead><tr><th>Signal</th><th>Source</th><th>Result</th><th>Score</th><th>Weight</th><th>Points</th></tr></thead><tbody>
        ${rows.map(r => html`<tr><td>${r.t}</td><td><${Src} k=${r.s} /></td><td class="muted">${r.shown}</td><td><span class="cellbar"><${Bar} v=${r.v} wide=${true} color=${r.v < 50 ? '#C0453B' : ''} /><span class="num">${r.v}</span></span></td><td class="num">${r.w}%</td><td class="num" style="font-weight:700">${(Math.round((r.w * r.v) / 10) / 10).toFixed(1)}</td></tr>`)}
        <tr class="total"><td colspan="4">Effectiveness</td><td class="num">100%</td><td class="num">${f1(m.eff)}</td></tr></tbody></table></div>
      <p class="note" style="margin-top:8px">Test scenarios are judged by AI reading the code against each scenario; they are not run. Weights shown are illustrative for this demo.</p></section>
    <section class="card tight"><div class="hd" style="padding:12px 10px 0"><h2>What ${first(x)} did in this module</h2></div><div class="tbl-wrap"><table style="min-width:680px"><thead><tr><th>Type</th><th>Activity</th><th>Result</th><th>Go deeper</th></tr></thead><tbody>
      ${acts.map(a => html`<tr><td class="muted">${a[0]}</td><td>${a[1]}</td><td><${Tag} tone="good">${a[0] === 'Quiz' ? `${m.quiz} of 10 correct` : a[0] === 'Coding task' ? `Done · ${plural(m.commits, 'commit')}` : a[0] === 'Interview' ? 'Done · 28 scored questions' : 'Done'}</${Tag}></td><td>${a[0] === 'Coding task' ? html`<a href=${base + '/code'}>Open submission \u2192</a>` : a[0] === 'Interview' ? html`<a href=${base + '/interview'}>Open interview \u2192</a>` : html`<span class="muted">\u2014</span>`}</td></tr>`)}</tbody></table></div>
      <p class="note" style="padding:0 10px 10px">Quizzes are shown for context and do not feed learnability.</p></section></div>`;
};

// ---------- 4a · coding ----------
const Coding = ({ c, x, m }) => {
  const [only, setOnly] = useState(false);
  const mod = c.modules[m.i], base = mp(c.id, x.id, m.n);
  const failing = m.scenOk.filter(v => !v).length;
  const why = (j, ok) => m.why[j] || (ok ? 'The code covers this case.' : 'No handling for this case was found in the submission.');
  const taskOf = j => `T${mod.tmap ? mod.tmap[j] : Math.min(m.tasks, 1 + Math.floor((j * m.tasks) / m.total))}`;
  const list = mod.scen.map((s, j) => ({ s, j, ok: m.scenOk[j] })).filter(r => !only || !r.ok);
  const text = `${failing === 0 ? 'Every test scenario is handled.' : `${m.passed} of ${m.total} test scenarios are handled; ${failing} ${failing === 1 ? 'is' : 'are'} not.`} ${m.tasksDone < m.tasks ? `${m.tasks - m.tasksDone} of ${m.tasks} tasks unfinished. ` : 'All tasks finished. '}${m.ai >= 95 ? `${first(x)} kept ${m.ai === 100 ? 'every' : m.ai + '% of'} AI suggestion${m.ai === 100 ? '' : 's'} without edits.` : `${m.ai}% of AI suggestions were kept without edits.`}`;
  return html`<div class="page"><${Crumbs} items=${[['Overview', '#/portfolio'], [c.cohort, '#/cohort/' + c.id], [x.name, lp(c.id, x.id)], ['M' + m.n, base], ['Coding task']]} />
    <${PageHead} eyebrow="Evidence · coding" title=${mod.name} sub=${`${x.name} · M${m.n} coding task · ${plural(m.commits, 'commit')}`}><a class="btn line" href=${base}>Back to module</a></${PageHead}>
    <${Answer} text=${text} />
    <section class="grid g4">
      <${Kpi} label=${html`Test scenarios <${Src} k="j" />`} value=${m.passed} unit=${'of ' + m.total} sub="Judged by AI reading the code" />
      <${Kpi} label=${html`Tasks completed <${Src} k="m" />`} value=${m.tasksDone} unit=${'of ' + m.tasks} sub=${m.tasksDone < m.tasks ? `Task ${m.tasksDone + 1} not finished` : 'All finished'} />
      <${Kpi} label=${html`AI code kept unedited <${Src} k="m" />`} value=${html`<span style=${m.ai >= 90 ? 'color:var(--bad)' : ''}>${m.ai}%</span>`} sub=${`${m.kept} of ${m.suggestions} suggestions`} />
      <${Kpi} label=${html`Prompt quality <${Src} k="j" />`} value=${m.promptQ.toFixed(1)} unit="/ 5" sub=${`${m.prompts} prompts written`} /></section>
    <section class="split">
      <div class="card"><div class="hd"><h2>The ${m.total} test scenarios</h2><span class="acts"><button type="button" class=${'chip' + (!only ? ' on' : '')} aria-pressed=${!only} onClick=${() => setOnly(false)}>All ${m.total}</button><button type="button" class=${'chip' + (only ? ' on' : '')} aria-pressed=${only} onClick=${() => setOnly(true)}>Not handled ${failing}</button></span></div>
        <div class="tbl-wrap"><table style="min-width:560px"><thead><tr><th>Task</th><th>Scenario</th><th>Result</th><th>Why, in one line</th></tr></thead><tbody>
          ${list.map(r => html`<tr><td class="muted">${taskOf(r.j)}</td><td>${r.s}</td><td>${r.ok ? html`<${Tag} tone="good">Handled</${Tag}>` : html`<${Tag} tone="bad">Not handled</${Tag}>`}</td><td class="xs muted">${why(r.j, r.ok)}</td></tr>`)}
          ${list.length === 0 && html`<tr><td colspan="4" class="empty-state">Every scenario is handled.</td></tr>`}</tbody></table></div></div>
      <div class="card"><div class="hd" style="margin-bottom:4px"><h2>Code quality</h2><${Src} k="j" /></div><p class="xs muted">Each grade comes with its reason, in plain words.</p>
        ${[['rel', 'Reliability'], ['main', 'Maintainability'], ['sec', 'Security']].map(([k, t]) => html`<div class="gr"><span class=${'grade ' + m.grades[k]}>${m.grades[k]}</span><div><b class="s">${t}</b><p class="xs muted">${GRADE_WHY[k][m.grades[k]]}</p></div></div>`)}
        <div class="gr"><span class=${'grade ' + (m.sig.pr >= 84 ? 'A' : m.sig.pr >= 71 ? 'B' : m.sig.pr >= 57 ? 'C' : 'D')} style="font-size:16px">${m.sig.pr}</span><div><b class="s">PR hygiene</b><p class="xs muted">${plural(m.commits, 'commit')}; ${m.sig.pr >= 75 ? 'clear messages and a description of what changed.' : 'short messages and no description of what changed.'}</p></div></div></div></section>
    <section class="card"><div class="hd"><h2>What a reviewer would ask ${first(x)}</h2><${Src} k="w" /></div><ul style="list-style:disc;padding-left:20px;display:flex;flex-direction:column;gap:6px" class="s">
      ${mod.scen.map((s, j) => [s, j]).filter(([, j]) => !m.scenOk[j]).slice(0, 2).map(([s]) => html`<li>What should happen here: "${s.toLowerCase()}"? Where would you handle it, and why there?</li>`)}
      <li>Which of the ${m.kept} AI suggestions you kept would you write differently now?</li></ul></section>
    <p class="note">Not shown to clients: AI cost, model names and internal labels.</p></div>`;
};

// ---------- 4b · interview ----------
const Interview = ({ c, x, m }) => {
  const mod = c.modules[m.i], base = mp(c.id, x.id, m.n);
  const tot = m.conc.reduce((t, k) => ({ well: t.well + k.well, partial: t.partial + k.partial, missed: t.missed + k.missed }), { well: 0, partial: 0, missed: 0 });
  const sorted = [...m.conc].sort((a, b) => (a.well - a.missed) / a.n - (b.well - b.missed) / b.n);
  const best = sorted[sorted.length - 1], worst = sorted[0];
  const answers = m.answers || [[best.name, mod.qs[0], 'well', 'A clear answer with an example from their own task.'], [sorted[2].name, mod.qs[1], 'partial', 'The main idea is right, but one important case was not mentioned.'], [worst.name, mod.qs[2], worst.missed ? 'missed' : 'partial', worst.missed ? 'The answer did not match how the code actually behaves.' : 'Correct in outline, but vague on how it works in practice.']];
  const tone = { well: 'good', partial: 'warn', missed: 'bad' }, word = { well: 'Well', partial: 'Partial', missed: 'Missed' };
  const asked = 28 + 1 + (m.interrupted ? 1 : 0);
  return html`<div class="page"><${Crumbs} items=${[['Overview', '#/portfolio'], [c.cohort, '#/cohort/' + c.id], [x.name, lp(c.id, x.id)], ['M' + m.n, base], ['Interview']]} />
    <${PageHead} eyebrow="Evidence · interview" title=${`${mod.name} interview`} sub=${`${x.name} · M${m.n} · AI interviewer · ${30 + (m.i % 3) * 3} min · ${asked} questions asked, 28 scored`}><a class="btn line" href=${base}>Back to module</a></${PageHead}>
    <${Answer} text=${`Strongest on ${best.name.toLowerCase()}; weakest on ${worst.name.toLowerCase()}. ${m.answers ? 'The answers match what the code shows.' : `Interview overall ${f0(m.ivAll)}.`}`} />
    <section class="card"><div class="hd"><h2>How ${f0(m.ivAll)} is made</h2><span><${Src} k="j" /> <${Info} k="iv" /></span></div>
      <div class="grid g3">
        <div class="box" style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;justify-content:space-between;align-items:baseline"><b style="display:inline">Technical</b><span class="num" style="font-size:28px;font-weight:700">${f0(m.tech)}</span></div><div style="display:flex;justify-content:space-between"><span>${W.tech.concept * 100}% · Conceptual depth</span><b class="num" style="display:inline;font-size:14px">${m.concept}</b></div><div style="display:flex;justify-content:space-between"><span>${W.tech.apply * 100}% · Application</span><b class="num" style="display:inline;font-size:14px">${m.apply}</b></div><span class="xxs muted">${W.tech.concept} \u00d7 ${m.concept} + ${W.tech.apply} \u00d7 ${m.apply} = ${f1(m.tech)}</span></div>
        <div class="box" style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;justify-content:space-between;align-items:baseline"><b style="display:inline">Communication</b><span class="num" style="font-size:28px;font-weight:700">${f0(m.comm)}</span></div><div style="display:flex;justify-content:space-between"><span>${W.comm.clarity * 100}% · Clarity</span><b class="num" style="display:inline;font-size:14px">${m.clarity}</b></div><div style="display:flex;justify-content:space-between"><span>${W.comm.term * 100}% · Right terms</span><b class="num" style="display:inline;font-size:14px">${m.term}</b></div><span class="xxs muted">${W.comm.clarity} \u00d7 ${m.clarity} + ${W.comm.term} \u00d7 ${m.term} = ${f1(m.comm)}</span></div>
        <div class="box" style="background:#1B1F4B;color:#FFF;display:flex;flex-direction:column;gap:8px"><div style="display:flex;justify-content:space-between;align-items:baseline"><b style="display:inline;color:#FFF">Interview overall</b><span class="num" style="font-size:28px;font-weight:700">${f0(m.ivAll)}</span></div><span style="color:#C9D2EA">Average of technical and communication: (${f1(m.tech)} + ${f1(m.comm)}) \u00f7 2 = ${f1(m.ivAll)}</span><span style="color:#9EE7EE" class="xs">The communication score feeds M${m.n} learnability.</span></div></div></section>
    <section class="card"><div class="hd"><h2>By concept, weakest first</h2><div class="legend"><span><i style="background:#1F6FB8"></i>Well ${tot.well}</span><span><i style="background:#F2B84B"></i>Partial ${tot.partial}</span><span><i style="background:#C0453B"></i>Missed ${tot.missed}</span><span>= ${tot.well + tot.partial + tot.missed} scored</span></div></div>
      ${sorted.map(k => html`<div class="conc"><span class="s">${k.name}</span><div class="stack3" role="img" aria-label=${`${k.well} well, ${k.partial} partial, ${k.missed} missed`}><span style=${`width:${(100 * k.well) / k.n}%;background:#1F6FB8`}></span><span style=${`width:${(100 * k.partial) / k.n}%;background:#F2B84B`}></span><span style=${`width:${(100 * k.missed) / k.n}%;background:#C0453B`}></span></div><span class="xs muted">${k.well} well · ${k.partial} partial · ${k.missed} missed</span></div>`)}</section>
    <section class="split">
      <div class="card"><div class="hd" style="margin-bottom:0"><h2>Questions and answers</h2><span class="xs muted">3 of 28 shown</span></div>
        ${answers.map(([cn, q, r, why], j) => html`<div class="qa"><div class="acts" style="gap:10px"><b>Q${[7, 12, 18][j]}</b><span class="xs muted">${cn}</span><${Tag} tone=${tone[r]}>${word[r]}</${Tag}></div><span>${q}</span><span class="xs muted">${why}</span></div>`)}
        <div class="qa muted"><div class="acts" style="gap:10px"><b>${m.interrupted ? `Q${asked - 1} · Q${asked}` : `Q${asked}`}</b><${Tag} tone="calm">Not scored</${Tag}></div><span class="xs">${m.interrupted ? 'Reconnect after a dropped connection, and the closing wrap-up.' : 'The closing wrap-up.'} Shown for completeness; ${m.interrupted ? 'they do' : 'it does'} not count toward any score.</span></div></div>
      <div style="display:flex;flex-direction:column;gap:20px">
        <div class="card"><div class="hd"><h2>Session integrity</h2><${Src} k="m" /></div><div class="s" style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;justify-content:space-between"><span>Interruptions</span><b>${m.interrupted ? `1, at Q${asked - 1}` : 'None'}</b></div><div style="display:flex;justify-content:space-between"><span>Resumed</span><b>${m.interrupted ? 'Yes, same session' : 'Not needed'}</b></div><div style="display:flex;justify-content:space-between"><span>Camera on throughout</span><b>Yes</b></div></div></div>
        <div class="card"><div class="hd"><h2>Does it match the code?</h2><${Src} k="w" /></div><p class="s muted">${m.answers ? 'Yes. The missed answer on a missing setting (Q18) matches the unhandled test scenario in the submission.' : m.scenOk.every(Boolean) ? 'Yes. Every test scenario is handled, and the technical answers are consistent with the code.' : `Partly. ${m.total - m.passed} test scenarios are not handled; check them against the weakest concept above.`}</p><a class="s" href=${base + '/code'}>Open the coding submission \u2192</a></div></div></section></div>`;
};

// ---------- how scores work ----------
const Scores = () => html`<div class="page"><${PageHead} eyebrow="Reference" title="How scores work" sub="Every number in Analytics, in plain words: what it is, how it's worked out, and what it is not." />
  <section class="card"><div class="hd"><h2>The ladder, from one number down to the evidence</h2></div><div class="ladder">
    <div style="background:#1B1F4B;color:#FFF"><b>Learnability</b><small style="color:#9EE7EE">one number per learner</small></div>${I.arrow}
    <div style="background:#E5F0F9"><b>Effectiveness ${W.learn.eff * 100}%</b><small style="color:#00528F">+ Communication ${W.learn.comm * 100}%</small></div>${I.arrow}
    <div style="background:#F0F6FC"><b>Signals</b><small style="color:#00528F">${W.eff.length} code signals · interview scores</small></div>${I.arrow}
    <div style="background:var(--soft)"><b>Evidence</b><small class="muted">the code, each scenario, each answer</small></div></div>
    <p class="s muted" style="margin-top:12px">Every screen lets you step one rung down. Nothing is shown that you can't trace to evidence.</p></section>
  <section class="card"><div class="hd"><h2>Where each number comes from</h2></div><div class="grid g3">
    <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-start"><${Src} k="m" /><span class="s muted">Counted directly by the platform: activities done, time, commits, AI suggestions kept.</span></div>
    <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-start"><${Src} k="j" /><span class="s muted">Rated by AI against a fixed rubric for each module.</span></div>
    <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-start"><${Src} k="w" /><span class="s muted">Sentences written from the stored numbers, such as the answer boxes. They add no new scores.</span></div></div></section>
  <section class="grid g2" aria-label="Glossary">${Object.entries(TERMS).map(([k, t]) => html`<article class="card" id=${'t-' + k} style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h2 style="font-size:19px">${t[0]}</h2><${Src} k=${t[1]} /></div><p>${t[2]}</p><p class="s muted"><b style="color:var(--ink)">How it's worked out.</b> ${t[3]}</p><p class="s muted"><b style="color:var(--ink)">What it is not.</b> ${t[4]}</p></article>`)}</section>
  <section class="card"><div class="hd"><h2>Rules these screens follow</h2></div><ul style="list-style:disc;padding-left:20px;display:flex;flex-direction:column;gap:6px" class="s">
    <li>People are ranked only against others in the same cohort and program.</li><li>Everyone enrolled is listed. Someone with no finished module shows as "Not ranked yet", never hidden.</li>
    <li>Cards show whole numbers; tables show one decimal. The same number never shows two different values.</li><li>Every AI-judged score shows its source, and test scenarios are labelled as judged, not run.</li></ul></section>
  <section class="preview"><span class="tag info">Coming in Phase 2</span><span>Skill levels (L1 to L5) against a target level per role, and a learnability score built from four parts you can see.</span><a href=${lp('orion', FOCUS.id) + '/next'}>Preview it</a></section>
  <p class="note">Weights on this page are illustrative for the demo.</p></div>`;

// ---------- reports ----------
const Reports = () => {
  const [prev, setPrev] = useState(null);
  const [freq, setFreq] = useState('Every Monday, 9:00');
  const row = (name, desc, when, state, tone, action, onClick) => html`<div class="rep"><div><b>${name}</b><div class="xs muted">${desc}</div></div><span class="xs muted">${when}</span><span><${Tag} tone=${tone}>${state}</${Tag}></span>${onClick ? html`<button type="button" class="btn sm" onClick=${onClick}>${action}</button>` : html`<span class="btn ghost sm" aria-disabled="true">${action}</span>`}</div>`;
  return html`<div class="page"><${PageHead} eyebrow="Reports" title="Reports" sub="Every report uses the same numbers as these screens. If a number ever differs, that's a bug." ><span class="demo-pill">Demo data</span></${PageHead}>
    ${COHORTS.map(c => { const live = c.status === 'active'; return html`<section class="card"><div class="hd" style="margin-bottom:0"><h2>${c.cohort}</h2><span class="xs muted">${c.program} · ${live ? `in progress, week ${c.week} of ${c.weeks}` : `completed ${c.end}`}</span></div>
      ${row('Gap analysis', 'Where each learner started, skill by skill, from the entry interview.', 'At program start', 'Ready', 'good', `Preview (${c.people.length})`, () => setPrev({ c, kind: 'gap' }))}
      ${live ? row('Progress report', 'One page for the cohort and one per learner: the numbers on these screens, ready to print.', 'Every Monday, 9:00', 'New', 'info', 'Preview', () => setPrev({ c, kind: 'progress' })) : row('Exit report', 'Final outcome per learner: Transformed, Progressed or Incomplete, with evidence.', 'After the exit interview', 'Ready', 'good', `Preview (${c.people.length})`, () => setPrev({ c, kind: 'exit' }))}
      ${row('Program one-pager', 'The cohort story on one page, for leadership.', live ? 'At program end' : `Completed ${c.end}`, live ? `After ${c.end}` : 'Ready', live ? 'calm' : 'good', live ? 'Locked' : 'Preview', live ? null : () => setPrev({ c, kind: 'exit' }))}
      ${row('Raw data', 'Learner table as CSV, with the same column names as the scoring guide.', 'Any time', 'Ready', 'good', 'Export CSV', () => { download(`${c.cohort.toLowerCase().replace(/\s+/g, '-')}-learners.csv`, learnersCsv(c)); toast('CSV downloaded'); })}</section>`; })}
    <section class="card"><div class="hd"><h2>Send it to my team automatically</h2></div><div class="grid g3 s">
      <label style="display:flex;flex-direction:column;gap:6px">Report<select class="field"><option>Progress report · ${COHORTS[0].cohort}</option></select></label>
      <label style="display:flex;flex-direction:column;gap:6px">How often<select class="field" onChange=${e => setFreq(e.target.value)}>${['Every Monday, 9:00', 'Every other Monday, 9:00', 'First Monday of the month'].map(t => html`<option value=${t} selected=${t === freq}>${t}</option>`)}</select></label>
      <label style="display:flex;flex-direction:column;gap:6px">Send to<select class="field"><option>Each learner's line manager</option><option>Me only</option><option>L&D team</option></select></label></div>
      <div class="acts" style="margin-top:14px"><button type="button" class="btn" onClick=${() => toast(`Schedule saved: ${freq}. (Demo: nothing is sent.)`)}>Save schedule</button><span class="xs muted">Managers get only their own people. Execs get the cohort page.</span></div></section>
    ${prev && html`<${ReportPreview} p=${prev} close=${() => setPrev(null)} />`}</div>`;
};

const ReportPreview = ({ p, close }) => {
  const { c, kind } = p, ref = useRef();
  useEffect(() => { const k = e => e.key === 'Escape' && close(); document.addEventListener('keydown', k); ref.current && ref.current.focus(); return () => document.removeEventListener('keydown', k); }, []);
  const title = { gap: 'Gap analysis', progress: 'Progress report', exit: 'Exit report' }[kind];
  return html`<div class="modal-bg" onClick=${e => e.target === e.currentTarget && close()}><div class="modal" role="dialog" aria-modal="true" aria-label=${title} tabindex="-1" ref=${ref}>
    <div class="acts" style="justify-content:space-between"><img src="media/logo.png" alt="Trumio" width="108" height="26" /><span class="acts"><button type="button" class="btn sm" onClick=${() => window.print()}>Print</button><button type="button" class="x" onClick=${close}>Close</button></span></div>
    <div><span class="eyebrow">${title} · ${CLIENT.name}</span><h2 style="font-size:22px;margin-top:4px">${c.cohort}: ${c.program}</h2><p class="xs muted">${kind === 'progress' ? `Week ${c.week} of ${c.weeks} · ${CLIENT.updated}` : kind === 'gap' ? `At program start, ${c.start}` : `Program ended ${c.end}`}</p></div>
    ${kind !== 'gap' && html`<p class="s" style="background:var(--soft);border-radius:8px;padding:12px 14px">${cohortAnswer(c)}</p>`}
    <div class="tbl-wrap"><table><thead><tr><th>Learner</th>${kind === 'gap' ? html`<th>Starting level</th><th>Biggest gap</th>` : html`<th>${kind === 'exit' ? 'Outcome' : 'Status'}</th><th>Progress</th><th>Learnability</th>`}</tr></thead><tbody>
      ${(kind === 'gap' ? c.people : [...c.ranked, ...c.people.filter(x => x.learn == null)]).map((x, j) => html`<tr><td>${x.name}</td>${kind === 'gap' ? html`<td>${x.a >= 0.72 ? 'L2 on most skills' : 'L1 to L2'}</td><td>${c.skills[(j * 3 + 4) % c.skills.length]}</td>` : html`<td><${Tag} tone=${kind === 'exit' ? (x.band === 'Incomplete' ? 'warn' : 'good') : x.status.tone}>${kind === 'exit' ? x.band : x.status.label}</${Tag}></td><td class="num">${x.progress}%</td><td class="num">${f1(x.learn)}</td>`}</tr>`)}</tbody></table></div>
    <p class="note">Demo preview built from the same sample data as the screens.</p></div></div>`;
};

// ---------- phase 2 preview ----------
const level = v => (v >= 76 ? 4 : v >= 68 ? 3 : v >= 58 ? 2 : 1);
const Next = ({ c, x }) => {
  const map = c.id === 'orion' ? [0, 1, 2, 3, 4, 5, 8, 7] : [0, 1, 2, 3, 4, 5, 6, 7];
  const rows = c.skills.map((s, j) => { const m = x.mods[map[j]]; const start = (x.a >= 0.72 && j % 3 !== 2) || j === 0 ? 2 : 1; const now = m.done ? Math.max(start, level(m.learn)) : null; return { s, start, now, m }; });
  const met = rows.filter(r => r.now != null && r.now >= 3).length, gained = rows.reduce((t, r) => t + (r.now != null ? r.now - r.start : 0), 0);
  const below = rows.filter(r => r.now != null && r.now < 3), none = rows.filter(r => r.now == null);
  const sd = Math.sqrt(mean(x.fin.map(m => (m.learn - x.learn) ** 2)) || 0);
  const parts = x.fin.length ? [['Velocity', 'How fast skill levels rise per week of learning', Math.round(Math.min(95, 40 + gained * 4))], ['Application', 'Uses a new skill correctly in a task it was not taught in', Math.round(x.eff)], ['Consistency', 'Steady quality across modules, few dips', Math.round(Math.max(30, 100 - sd * 6))], ['Independence', 'Solves without leaning on AI suggestions unedited', Math.round(Math.max(20, 100 - mean(x.ais) * 0.5))]] : [];
  const ov = parts.length ? r1(mean(parts.map(p => p[2]))) : null;
  const lowP = parts.length ? [...parts].sort((a, b) => a[2] - b[2])[0] : null;
  return html`<div class="page"><section class="preview" role="note"><span class="tag" style="background:#4338E0;color:#FFF">Phase 2 preview</span><span>The same learner on the proposed scoring model. Not live yet: it needs skill levels per role and the four-part learnability score. Numbers are illustrative.</span><a href=${lp(c.id, x.id)}>See today's version</a></section>
    <${Crumbs} items=${[['Overview', '#/portfolio'], [c.cohort, '#/cohort/' + c.id], [x.name, lp(c.id, x.id)], ['Phase 2 preview']]} />
    <${PageHead} eyebrow="Learner · new model" title=${x.name} sub=${`Target role: ${c.role} · target level L3 on every skill`}><span class="demo-pill">Demo data</span></${PageHead}>
    <${Answer} text=${`${met} of ${c.skills.length} skills are at the target level.${below.length ? ` ${below.map(r => r.s).join(' and ')} ${below.length === 1 ? 'is' : 'are'} below target.` : ''}${none.length ? ` ${plural(none.length, 'skill')} not assessed yet.` : ''}${lowP ? ` The weakest part of learnability is ${lowP[0].toLowerCase()}.` : ''}`} />
    <section class="grid g3"><${Kpi} label="Role readiness" value=${met} unit=${`of ${c.skills.length} skills at L3+`} sub="Was 0 at entry" /><${Kpi} label="Levels gained" value=${'+' + gained} sub=${`Across ${rows.length - none.length} assessed skills`} /><${Kpi} label="Learnability (new)" value=${f1(ov)} sub="Average of the four parts below" /></section>
    <section class="card"><div class="hd"><h2>Skills against the target</h2><div class="legend"><span><i style="background:#9CC3E8"></i>Level at entry</span><span><i style="background:#1F6FB8"></i>Gained in the program</span><span><i style="box-shadow:inset 0 0 0 2px #16212C"></i>Target L3</span></div></div>
      <div class="skill xs muted" style="border:0;padding-top:0"><span></span><div class="lv" style="text-align:center"><b>L1</b><b>L2</b><b>L3</b><b>L4</b><b>L5</b></div><span></span><span></span></div>
      ${rows.map(r => html`<div class="skill"><span class="s">${r.s}</span><div class="lv" role="img" aria-label=${`${r.s}: ${r.now ? `L${r.start} to L${r.now}` : `L${r.start}, in progress`}`}>${[1, 2, 3, 4, 5].map(l => html`<span class=${l === 3 ? 't' : ''} style=${`background:${(r.now || r.start) >= l ? (l > r.start ? '#1F6FB8' : '#9CC3E8') : '#EEF1F4'}`}></span>`)}</div><span class="xs muted">${r.now ? `L${r.start} \u2192 L${r.now}` : `L${r.start} · in progress`}</span>${r.now == null ? html`<${Tag} tone="calm">Not assessed yet</${Tag}>` : r.now >= 3 ? html`<${Tag} tone="good">At target</${Tag}>` : html`<${Tag} tone="warn">Below target</${Tag}>`}</div>`)}</section>
    ${parts.length > 0 && html`<section class="card"><div class="hd"><h2>Learnability, in four parts you can see</h2><span class="xs muted">Proposed model · weights to be agreed</span></div><div class="grid g4">
      ${parts.map(([t, d, v]) => html`<div class="box" style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;justify-content:space-between;align-items:baseline"><b style="display:inline">${t}</b><span class="num" style=${`font-size:26px;font-weight:700;color:${v < 60 ? 'var(--bad)' : 'var(--ink)'}`}>${v}</span></div><${Bar} v=${v} wide=${true} color=${v < 60 ? '#C0453B' : ''} /><span class="xs muted">${d}</span></div>`)}</div>
      <p class="s muted" style="margin-top:12px">Today's single learnability number hides why it is high or low. Splitting it shows ${first(x)}'s real gap: ${lowP[0].toLowerCase()}.</p></section>`}</div>`;
};

// ---------- demo controls ----------
const Demo = ({ role, setRole, route }) => {
  const [open, set] = useState(false);
  return html`<aside class="demo" aria-label="Demo controls">${open && html`<div class="panel"><b>View as</b><div class="g">${[['admin', 'L&D head'], ['exec', 'Exec']].map(([k, t]) => html`<button type="button" class=${role === k ? 'on' : ''} aria-pressed=${role === k} onClick=${() => setRole(k)}>${t}</button>`)}</div>
    <b>Jump to</b><div class="g"><a href="#/portfolio">Overview</a><a href="#/cohort/orion">Cohort</a><a href=${lp('orion', FOCUS.id)}>Learner</a><a href=${mp('orion', FOCUS.id, 5)}>Module</a><a href=${mp('orion', FOCUS.id, 5) + '/code'}>Coding</a><a href=${mp('orion', FOCUS.id, 5) + '/interview'}>Interview</a></div>
    <div class="g"><a href="#">Demo start page</a></div><p>Sample people and companies. Nothing is saved or sent.</p></div>`}
    <button type="button" aria-expanded=${open} onClick=${() => set(!open)}>${open ? 'Close demo controls' : 'Demo controls'}</button></aside>`;
};

const NotFound = () => html`<div class="page"><${PageHead} eyebrow="Not found" title="That page isn't here" sub="The link may be from an older version of the demo." /><a class="btn" style="align-self:flex-start" href="#/portfolio">Go to the overview</a></div>`;

// ---------- router ----------
const App = () => {
  const read = () => location.hash.replace(/^#\/?/, '');
  const [route, setRoute] = useState(read());
  const [role, setRoleS] = useState(store.get('role', 'admin') === 'exec' ? 'exec' : 'admin');
  const [msg, setMsg] = useState('');
  toastSet = t => { setMsg(t); clearTimeout(toastSet.t); toastSet.t = setTimeout(() => setMsg(''), 2600); };
  const setRole = r => { store.set('role', r); setRoleS(r); };
  useEffect(() => { const f = () => { setRoute(read()); window.scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const seg = route.split('/').filter(Boolean);
  let page = null, title = 'Trumio Analytics demo';
  if (!seg.length) return html`<${Start} setRole=${setRole} />`;
  if (seg[0] === 'portfolio') { page = html`<${Portfolio} role=${role} />`; title = 'Overview'; }
  else if (seg[0] === 'cohort' && cohort(seg[1])) { const c = cohort(seg[1]); page = seg[2] === 'learners' ? html`<${Learners} c=${c} />` : html`<${Cohort} c=${c} role=${role} />`; title = c.cohort; }
  else if (seg[0] === 'learner' && person(seg[1], seg[2])) {
    const c = cohort(seg[1]), x = person(seg[1], seg[2]); title = x.name;
    if (seg[3] === 'next') page = html`<${Next} c=${c} x=${x} />`;
    else if (seg[3] === 'm' && x.mods[+seg[4] - 1]) { const m = x.mods[+seg[4] - 1]; page = seg[5] === 'code' && m.done ? html`<${Coding} c=${c} x=${x} m=${m} />` : seg[5] === 'interview' && m.done ? html`<${Interview} c=${c} x=${x} m=${m} />` : html`<${Module} c=${c} x=${x} m=${m} />`; }
    else if (!seg[3]) page = html`<${Learner} c=${c} x=${x} />`;
  } else if (seg[0] === 'scores') { page = html`<${Scores} />`; title = 'How scores work'; }
  else if (seg[0] === 'reports') { page = html`<${Reports} />`; title = 'Reports'; }
  document.title = `${title} · Trumio Analytics demo`;
  return html`<${Shell} route=${route} role=${role}>${page || html`<${NotFound} />`}</${Shell}><${Demo} role=${role} setRole=${setRole} route=${route} />${msg && html`<div class="toast" role="status">${msg}</div>`}`;
};

const root = document.getElementById('app');
root.textContent = '';
render(html`<${App} />`, root);
