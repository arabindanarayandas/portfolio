import { html, render, useEffect, useState, useRef } from './lib/preact.js';
import { CLIENT, W, COHORTS, cohort, person, FOCUS, TERMS, GRADE_WHY, r1, mean } from './data.js';

// ---------- helpers ----------
const f1 = x => (x == null ? '\u2014' : x.toFixed(1));
const f0 = x => (x == null ? '\u2014' : String(Math.round(x)));
const first = x => x.name.split(' ')[0];
const initials = n => n.split(' ').map(s => s[0]).join('').slice(0, 2);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
const store = {
  get: (k, d) => { try { const v = localStorage.getItem('tad2-' + k); return v == null ? d : v; } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem('tad2-' + k, v); } catch (e) { /* storage blocked */ } }
};
// routes are plain hash names, so they work in any host
const R = {
  overview: 'overview', story: n => `story-${n}`, cohort: c => `cohort-${c}`, learners: c => `learners-${c}`,
  learner: (c, p) => `learner-${c}-${p}`, module: (c, p, n) => `module-${c}-${p}-${n}`, code: (c, p, n) => `code-${c}-${p}-${n}`,
  interview: (c, p, n) => `interview-${c}-${p}-${n}`, next: (c, p) => `next-${c}-${p}`, scores: 'scores', reports: 'reports'
};
const go = r => { location.hash = r; };
const H = r => '#' + r;
let toastSet = () => {};
const toast = m => toastSet(m);
const heat = w => { if (w == null) return ['transparent', 'var(--faint)']; const v = Math.round(w); return v >= 75 ? ['var(--g1)', 'var(--bg)'] : v >= 70 ? ['var(--g2)', 'var(--bg)'] : v >= 65 ? ['var(--g3)', '#FFFFFF'] : v >= 60 ? ['var(--g4)', 'var(--ink)'] : ['var(--risk-bg)', 'var(--risk)']; };
const statusCls = k => ({ ok: 'ok', watch: 'watch', behind: 'bad', done: 'ok' }[k]);
const csvCell = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const learnersCsv = c => [['Rank', 'Learner', 'Role', 'Status', 'Progress %', 'Modules done', 'Learnability', 'Effectiveness', 'Communication', 'AI code kept unedited, last 3 tasks %', 'Last active'],
  ...c.people.map(x => [x.rank || '', x.name, x.role, x.band || x.status.label, x.progress, `${x.fin.length} of ${c.modules.length}`, f1(x.learn), f1(x.eff), f1(x.comm), x.aiLast3 ?? '', x.lastSeen])].map(r => r.map(csvCell).join(',')).join('\n');
const copyCsv = async c => { try { await navigator.clipboard.writeText(learnersCsv(c)); toast('Learner table copied as CSV. Paste it into a spreadsheet.'); } catch (e) { toast('Copy was blocked by this browser.'); } };

// ---------- small pieces ----------
const Src = ({ k }) => html`<span class=${'src ' + k}>${{ m: 'Measured', j: 'AI-judged', w: 'AI-written' }[k]}</span>`;
const Tag = ({ x }) => html`<span class=${'tag ' + statusCls(x.status.k)}>${x.band || x.status.label}</span>`;
const Grade = ({ g, label }) => html`<span class=${'grade ' + g} title=${label ? `${label}: ${g}` : g}>${label ? label[0] + '\u2009' : ''}${g}</span>`;
const Bar = ({ v, w }) => html`<span class=${'bar' + (w ? ' w' : '')}><span style=${`width:${Math.max(0, Math.min(100, v))}%`}></span></span>`;
const Who = ({ x, sub }) => html`<span class="who"><span class="av">${initials(x.name)}</span><span><b>${x.name}</b>${sub && html`<small>${sub}</small>`}</span></span>`;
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
  return html`<span class="iw" ref=${ref}><button type="button" class="ib" aria-expanded=${open} aria-label=${'What is ' + t[0] + '?'} onClick=${e => { e.preventDefault(); e.stopPropagation(); set(!open); }}>i</button>
    ${open && html`<span class=${'pop' + (left ? ' left' : '')} role="dialog" aria-label=${t[0]}><b>${t[0]}</b><span>${t[2]}</span><span><strong>How it's worked out.</strong> ${t[3]}</span><span><strong>What it is not.</strong> ${t[4]}</span><a href=${H(R.scores)}>Full scoring guide</a></span>`}</span>`;
};
const Stat = ({ label, value, unit, sub, info, href, left }) => {
  return html`<div class="stat"><span class="l">${label}${info && html`<${Info} k=${info} left=${left} />`}</span><span class="v">${value}${unit && html` <small>${unit}</small>`}</span>${sub && html`<span class="d">${href ? html`<a href=${href}>${sub} \u2192</a>` : sub}</span>`}</div>`;
};
const Stats = ({ children }) => html`<section class="stats" aria-label="Key numbers">${children}</section>`;
const Block = ({ title, note, children, right }) => html`<div class="block">${(title || note || right) && html`<div class="hd">${title && html`<h3>${title}</h3>`}${note && html`<p>${note}</p>`}${right}</div>`}${children}</div>`;
// every section on every page reads the same way: a question, the answer, then the evidence
const Section = ({ q, a, children }) => html`<section class="section"><header><h2>${q}</h2>${a && html`<p>${a}</p>`}</header>${children}</section>`;
const Crumbs = ({ items }) => html`<nav class="crumbs" aria-label="You are here">${items.map((it, j) => html`${j > 0 && html`<span aria-hidden="true">/</span>`}${it[1] ? html`<a href=${H(it[1])}>${it[0]}</a>` : html`<span aria-current="page">${it[0]}</span>`}`)}</nav>`;
const Head = ({ eyebrow, title, sub, children }) => html`<header class="ph"><div class="t"><span class="eyebrow">${eyebrow}</span><h1>${title}</h1>${sub && html`<span class="sub">${sub}</span>`}</div>${children && html`<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">${children}</div>`}</header>`;
const Sample = () => html`<p class="sample">Sample data. Every company, program and person here is invented, and scoring weights are illustrative.</p>`;

// ---------- sentences worked out from the data ----------
const modLabel = (c, i) => `M${i + 1}, ${c.modules[i].name}`;
const bestWorst = c => { const ok = c.modAvg.map((m, i) => ({ ...m, i })).filter(m => m.n >= 3).sort((a, b) => b.avg - a.avg); return [ok[0], ok[ok.length - 1]]; };
const counts = c => ({ ok: c.people.filter(x => x.status.k === 'ok').length, watch: c.people.filter(x => x.status.k === 'watch'), behind: c.people.filter(x => x.status.k === 'behind') });
const bands = c => { const T = c.people.filter(x => x.band === 'Transformed').length, P = c.people.filter(x => x.band === 'Progressed').length; return { T, P, I: c.people.length - T - P }; };
const portfolioAnswer = () => {
  const a = COHORTS[0], d = COHORTS[1], k = counts(a), b = bands(d);
  return html`Broadly on plan. <b>${k.ok} of ${a.people.length}</b> learners in ${a.cohort} are on track, and ${d.cohort} finished with <b>${b.T + b.P} of ${d.people.length}</b> Progressed or better.`;
};
const pulseAnswer = c => { const k = counts(c); return html`<b>${c.progress}%</b> of the program is done against a plan of ${c.plan}% for week ${c.week}. <b>${k.ok} of ${c.people.length}</b> learners are on track; ${k.behind.length} are behind and ${k.watch.length} ${k.watch.length === 1 ? 'is' : 'are'} on watch.`; };
const scatterAnswer = c => {
  const r = c.ranked, be = [...r].sort((a, b) => b.eff - a.eff)[0], bc = [...r].sort((a, b) => b.comm - a.comm)[0];
  const me = [...r.map(x => x.eff)].sort((a, b) => a - b)[r.length >> 1], mc = [...r.map(x => x.comm)].sort((a, b) => a - b)[r.length >> 1];
  const low = r.filter(x => x.eff < me && x.comm < mc).map(first);
  return html`${first(be)} builds best and ${first(bc)} explains best.${low.length ? html` <b>${low.join(', ')}</b> sit below the median on both.` : ''}`;
};
const heatAnswer = c => { const [b, w] = bestWorst(c); return html`<b>${modLabel(c, w.i)}</b> is the hardest so far, averaging ${f1(w.avg)}. The easiest is ${modLabel(c, b.i)} at ${f1(b.avg)}.`; };
const learnerAnswer = (c, x) => {
  const n = first(x);
  if (!x.fin.length) return html`${n} has not finished a module yet, so there is no score. ${x.mods[0].pct}% of the first module is done.`;
  const worst = [...x.fin].sort((a, b) => a.learn - b.learn)[0];
  const lead = x.rank <= 3 ? `One of the strongest in the cohort, rank ${x.rank} of ${x.of}` : x.rank >= x.of - 2 ? `In the bottom third of the cohort, rank ${x.rank} of ${x.of}` : `Mid-cohort, rank ${x.rank} of ${x.of}`;
  const pace = c.status === 'done' ? `, finished ${x.band}` : x.progress >= c.plan + 10 ? ', ahead of schedule' : x.progress < c.plan - 10 ? ', behind schedule' : ', on schedule';
  const gap = x.eff - x.comm > 8 ? `explaining (${f0(x.comm)}) lags building (${f0(x.eff)})` : x.comm - x.eff > 5 ? `explaining (${f0(x.comm)}) is ahead of building (${f0(x.eff)})` : 'building and explaining are level';
  return html`${lead}${pace}. Learnability <b>${f1(x.learn)}</b>; ${gap}. Lowest module: M${worst.n} at ${f1(worst.learn)}.`;
};
const aiAnswer = x => {
  const v = x.mods.filter(m => m.ai != null); if (!v.length) return 'No coding task finished yet.';
  const hi = [...v].sort((a, b) => b.ai - a.ai)[0];
  return html`AI code kept unedited went from <b>${v[0].ai}%</b> in M${v[0].n} to <b>${hi.ai}%</b> in M${hi.n}${hi !== v[v.length - 1] ? html`, then ${v[v.length - 1].ai}% in M${v[v.length - 1].n}` : ''}. Prompt quality stayed between ${Math.min(...x.fin.map(m => m.promptQ)).toFixed(1)} and ${Math.max(...x.fin.map(m => m.promptQ)).toFixed(1)} out of 5.`;
};
// ---------- charts ----------
const ModuleChart = ({ x }) => {
  const mods = x.fin; if (!mods.length) return html`<p class="empty">No finished modules yet.</p>`;
  const Wd = 900, Ht = 280, x0 = 44, gap = (Wd - x0 - 16) / mods.length, bw = Math.min(36, gap / 3.4), y = v => 236 - 2 * v;
  const pts = mods.map((m, j) => [x0 + gap * j + gap / 2, y(m.learn)]);
  return html`<svg viewBox=${`0 0 ${Wd} ${Ht}`} width="100%" role="img" aria-label="Effectiveness and communication bars with the learnability line, per finished module">
    ${[0, 25, 50, 75, 100].map(g => html`<line x1=${x0} x2=${Wd - 8} y1=${y(g)} y2=${y(g)} stroke="var(--line)" /><text x=${x0 - 8} y=${y(g) + 4} font-size="11" text-anchor="end" fill="var(--faint)">${g}</text>`)}
    ${mods.map((m, j) => { const cx = x0 + gap * j + gap / 2; return html`<a href=${H(R.module(x.cohortId, x.id, m.n))}><rect x=${cx - bw - 3} y=${y(m.eff)} width=${bw} height=${236 - y(m.eff)} rx="3" fill="var(--g1)" /><rect x=${cx + 3} y=${y(m.comm)} width=${bw} height=${236 - y(m.comm)} rx="3" fill="var(--g4)" />
      <text x=${cx - bw / 2 - 3} y="228" font-size="11" font-weight="600" text-anchor="middle" fill="var(--bg)">${f0(m.eff)}</text><text x=${cx + bw / 2 + 3} y="228" font-size="11" font-weight="600" text-anchor="middle" fill="var(--ink)">${f0(m.comm)}</text>
      <text x=${cx} y="258" font-size="12" font-weight="600" text-anchor="middle" fill="var(--ink)">M${m.n}</text><text x=${cx} y="273" font-size="10.5" text-anchor="middle" fill="var(--faint)">${m.name.split(/,| and /)[0].slice(0, 24)}</text></a>`; })}
    <polyline points=${pts.map(p => p.join(',')).join(' ')} fill="none" stroke="var(--accent)" stroke-width="2" />
    ${pts.map((p, j) => html`<circle cx=${p[0]} cy=${p[1]} r="5" fill="var(--bg)" stroke="var(--accent)" stroke-width="2.5" /><text x=${p[0]} y=${p[1] - 11} font-size="12" font-weight="700" text-anchor="middle" fill="var(--accent)" paint-order="stroke" stroke="var(--bg)" stroke-width="4">${f1(mods[j].learn)}</text>`)}
  </svg>`;
};
const ChartKey = () => html`<div class="legend"><span><i style="background:var(--g1)"></i>Effectiveness, what they build</span><span><i style="background:var(--g4)"></i>Communication, how they explain</span><span><i style="background:transparent;border:2.5px solid var(--accent);border-radius:50%"></i>Learnability</span></div>`;

const AiChart = ({ x }) => {
  const v = x.mods.filter(m => m.ai != null); if (!v.length) return html`<p class="empty">No coding tasks finished yet.</p>`;
  const Wd = 640, Ht = 220, y = s => 24 + 150 * (1 - (Math.max(s, 50) - 50) / 50), step = (Wd - 120) / Math.max(1, v.length - 1);
  const pts = v.map((m, j) => [70 + j * step, y(m.ai)]);
  return html`<svg viewBox=${`0 0 ${Wd} ${Ht}`} width="100%" role="img" aria-label="Share of AI-written code kept unedited, per coding task">
    <rect x="44" y=${y(100)} width=${Wd - 54} height=${y(90) - y(100)} fill="var(--risk-bg)" />
    ${[50, 75, 100].map(g => html`<line x1="44" x2=${Wd - 10} y1=${y(g)} y2=${y(g)} stroke="var(--line)" /><text x="36" y=${y(g) + 4} font-size="11" text-anchor="end" fill="var(--faint)">${g}%</text>`)}
    <polyline points=${pts.map(p => p.join(',')).join(' ')} fill="none" stroke="var(--ink)" stroke-width="2" />
    ${pts.map((p, j) => html`<circle cx=${p[0]} cy=${p[1]} r="4.5" fill=${v[j].ai >= 95 ? 'var(--risk)' : 'var(--ink)'} /><text x=${p[0]} y=${p[1] - 10} font-size="12" font-weight="600" text-anchor="middle" fill="var(--ink)" paint-order="stroke" stroke="var(--bg)" stroke-width="4">${v[j].ai}%</text><text x=${p[0]} y=${Ht - 8} font-size="12" text-anchor="middle" fill="var(--faint)">M${v[j].n}</text>`)}
  </svg>`;
};

// ---------- views: each is one idea, reused by the story and by the free pages ----------
const PortfolioView = ({ role }) => {
  const a = COHORTS[0], d = COHORTS[1], all = COHORTS.flatMap(c => c.people), ranked = COHORTS.flatMap(c => c.ranked), k = counts(a), b = bands(d);
  const avg = Math.round(mean(ranked.map(x => x.learn)));
  return html`<${Stats}>
      <${Stat} label="People upskilling" value=${all.length} sub=${`${a.people.length} in progress, ${d.people.length} completed`} />
      <${Stat} label="On track now" value=${k.ok} unit=${'of ' + a.people.length} sub=${`${a.people.length - k.ok} need attention`} info="status" href=${H(R.cohort(a.id))} />
      <${Stat} label="Completed well" value=${b.T + b.P} unit=${'of ' + d.people.length} sub="Progressed or better at exit" href=${H(R.cohort(d.id))} />
      <${Stat} label="Average learnability" value=${avg} unit="/100" sub=${`${ranked.length} ranked learners`} info="learn" left=${true} />
    </${Stats}>
    <${Block} title="Your cohorts" note="Not ranked against each other: they run different programs.">
      <div class="scroll"><table style="min-width:760px"><thead><tr><th>Cohort</th><th>Status</th><th>Where it stands</th><th>Median learnability</th><th></th></tr></thead><tbody>
        ${COHORTS.map(c => { const live = c.status === 'active', kk = counts(c), bb = bands(c); return html`<tr class="go" onClick=${() => go(R.cohort(c.id))}>
          <td><b>${c.cohort}</b><div class="xs muted">${c.program} · ${plural(c.people.length, 'learner')}</div></td>
          <td>${live ? html`<span class="tag ok">Week ${c.week} of ${c.weeks}</span>` : html`<span class="tag plain">Completed ${c.end.slice(0, -5)}</span>`}</td>
          <td>${live ? html`<span class="cb"><${Bar} v=${c.progress} w=${true} /><span class="num">${c.progress}% · plan ${c.plan}%</span></span><div class="xs muted">${kk.ok} on track, ${c.people.length - kk.ok} need attention</div>` : html`<span class="num">${bb.T + bb.P} of ${c.people.length} Progressed or better</span><div class="xs muted">${bb.T} Transformed, ${bb.P} Progressed, ${bb.I} Incomplete</div>`}</td>
          <td class="num" style="font-size:18px;font-weight:600">${f0(c.learnMedian)}</td><td style="text-align:right"><a href=${H(R.cohort(c.id))}>Open</a></td></tr>`; })}
      </tbody></table></div></${Block}>`;
};

const Pulse = ({ c }) => {
  const k = counts(c), n = c.people.length, okP = c.people.filter(x => x.status.k === 'ok');
  const lo = 50, hi = 85, X = v => (100 * (v - lo)) / (hi - lo);
  return html`<div class="two">
    <${Block} title="Progress against plan" note=${`Week ${c.week} of ${c.weeks}`}>
      <div style="display:flex;align-items:baseline;gap:10px;margin-bottom:12px"><span style="font-size:40px;font-weight:600;letter-spacing:-.02em" class="num">${c.progress}%</span><span class="muted">done · plan ${c.plan}%</span></div>
      <div class="track" role="img" aria-label=${`${c.progress}% done, plan ${c.plan}%`}><span style=${`width:${c.progress}%`}></span><i style=${`left:${c.plan}%`} title="Plan"></i></div>
      <p class="s" style="margin-bottom:14px">${c.progress >= c.plan ? `${c.progress - c.plan} points ahead of plan.` : `${c.plan - c.progress} ${c.plan - c.progress === 1 ? 'point' : 'points'} behind plan.`} ${c.weeks - c.week} weeks to go.</p><div class="axis" style="margin-top:8px"><span>Start ${c.start}</span><span style="color:var(--accent)">Plan for this week</span><span>End ${c.end}</span></div>
    </${Block}>
    <${Block} title="Where every learner stands" note=${plural(n, 'learner')}>
      <div class="split" role="img" aria-label=${`${k.ok} on track, ${k.watch.length} on watch, ${k.behind.length} behind`}>
        <div style=${`flex:${k.ok};background:var(--g1);color:var(--bg)`}>${k.ok} on track</div>${k.watch.length > 0 && html`<div style=${`flex:${k.watch.length};background:var(--g4)`}>${k.watch.length}</div>`}${k.behind.length > 0 && html`<div style=${`flex:${k.behind.length};background:var(--risk-bg);color:var(--risk)`}>${k.behind.length}</div>`}</div>
      <div class="groups"><div><h3 style="margin-bottom:6px">On track</h3><ul class="xs muted">${okP.map(x => html`<li><a href=${H(R.learner(c.id, x.id))}>${x.name}</a></li>`)}</ul></div>
        <div><h3 style="margin-bottom:6px">Watch</h3><ul class="xs muted">${k.watch.map(x => html`<li><a href=${H(R.learner(c.id, x.id))}>${x.name}</a></li>`)}</ul><h3 style="margin:12px 0 6px;color:var(--risk)">Behind</h3><ul class="xs muted">${k.behind.map(x => html`<li><a href=${H(R.learner(c.id, x.id))}>${x.name}</a></li>`)}</ul></div></div>
    </${Block}></div>
    <${Block} title="Learnability, every ranked learner" note=${`Median ${f1(c.learnMedian)} · one dot per person`}>
      <div class="strip" role="img" aria-label=${`${c.ranked.length} learners between ${f0(Math.min(...c.ranked.map(x => x.learn)))} and ${f0(Math.max(...c.ranked.map(x => x.learn)))}`}>${c.ranked.map(x => html`<a href=${H(R.learner(c.id, x.id))} class=${statusCls(x.status.k) === 'ok' ? '' : statusCls(x.status.k)} title=${`${x.name}: ${f1(x.learn)}`} style=${`left:${X(x.learn)}%`}></a>`)}<span style=${`position:absolute;left:${X(c.learnMedian)}%;top:4px;bottom:4px;width:2px;background:var(--accent)`}></span></div>
      <div class="axis"><span>50</span><span>60</span><span>70</span><span>80</span></div></${Block}>`;
};

const Attention = ({ c }) => {
  const need = [...c.people.filter(x => x.status.k === 'behind'), ...c.people.filter(x => x.status.k === 'watch')];
  if (!need.length) return html`<${Block}><p class="empty">Nobody needs attention right now.</p></${Block}>`;
  return html`<${Block} title=${`${plural(need.length, 'person', 'people')} to act on`} note="Why, since when, and the next step">${need.map(x => html`<a class="att" href=${H(R.learner(c.id, x.id))}><${Who} x=${x} sub=${x.role} /><span class="why s">${x.status.why}</span><span><span class=${'tag ' + statusCls(x.status.k)}>${x.status.label} · ${x.status.since}</span></span><span class="todo s muted">${x.status.todo}</span></a>`)}</${Block}>`;
};

const Scatter = ({ c }) => {
  const [tip, setTip] = useState(null);
  const r = c.ranked, es = r.map(x => x.eff), cs = r.map(x => x.comm);
  const ex = [Math.floor(Math.min(...es) / 5) * 5 - 5, Math.ceil(Math.max(...es) / 5) * 5 + 5], cy = [Math.floor(Math.min(...cs) / 5) * 5 - 5, Math.ceil(Math.max(...cs) / 5) * 5 + 5];
  const X = v => (100 * (v - ex[0])) / (ex[1] - ex[0]), Y = v => 100 - (100 * (v - cy[0])) / (cy[1] - cy[0]);
  const me = [...es].sort((a, b) => a - b)[es.length >> 1], mc = [...cs].sort((a, b) => a - b)[cs.length >> 1];
  const cls = x => (x.band === 'Incomplete' ? 'bad' : statusCls(x.status.k) === 'ok' ? '' : statusCls(x.status.k));
  return html`<${Block} right=${html`<div class="legend"><span><i style="background:var(--ink);border-radius:50%"></i>On track</span><span><i style="background:var(--g3);border-radius:50%"></i>Watch</span><span><i style="background:var(--risk);border-radius:50%"></i>Behind</span><span><i style="background:var(--accent);width:2px"></i>Cohort median</span></div>`} title="Builds versus explains">
    <div style="display:grid;grid-template-columns:28px minmax(0,1fr);gap:8px"><div style="display:flex;align-items:center;justify-content:center"><span class="xs muted" style="transform:rotate(-90deg);white-space:nowrap">Communication \u2192</span></div>
    <div><div class="sc" role="img" aria-label="Each learner placed by effectiveness and communication">
      <span style=${`position:absolute;left:${X(me)}%;top:0;bottom:0;width:1px;background:var(--accent);opacity:.6`}></span><span style=${`position:absolute;top:${Y(mc)}%;left:0;right:0;height:1px;background:var(--accent);opacity:.6`}></span>
      <span class="q" style="right:12px;top:10px">Builds and explains well</span><span class="q" style="left:12px;top:10px">Explains well, builds less</span><span class="q" style="right:12px;bottom:10px">Builds well, explains less</span><span class="q" style="left:12px;bottom:10px">Needs support on both</span>
      ${r.map(x => html`<a class=${'dot ' + cls(x)} href=${H(R.learner(c.id, x.id))} style=${`left:${X(x.eff)}%;top:${Y(x.comm)}%`} aria-label=${`${x.name}: effectiveness ${f1(x.eff)}, communication ${f1(x.comm)}`} onMouseEnter=${() => setTip(x)} onMouseLeave=${() => setTip(null)} onFocus=${() => setTip(x)} onBlur=${() => setTip(null)}></a><span class="nm" style=${`left:${X(x.eff)}%;top:${Y(x.comm)}%`}>${first(x)}</span>`)}
      ${tip && html`<span class="tip" style=${`left:${X(tip.eff)}%;top:${Y(tip.comm)}%`}><b>${tip.name}</b><br />Effectiveness ${f1(tip.eff)} · Communication ${f1(tip.comm)}<br />Learnability ${f1(tip.learn)}</span>`}
    </div><div class="axis" style="margin-top:6px"><span>${ex[0]}</span><span>Effectiveness \u2192</span><span>${ex[1]}</span></div></div></div>
    ${c.people.some(x => x.learn == null) && html`<p class="note" style="margin-top:10px">Not on the chart: ${c.people.filter(x => x.learn == null).map(x => x.name).join(', ')}, who has not finished a module.</p>`}</${Block}>`;
};

const Heatmap = ({ c, mark }) => {
  const rows = [...c.ranked, ...c.people.filter(x => x.learn == null)];
  return html`<${Block} title="Module heatmap" right=${html`<div class="legend"><span><i style="background:var(--g1)"></i>75+</span><span><i style="background:var(--g2)"></i>70\u201374</span><span><i style="background:var(--g3)"></i>65\u201369</span><span><i style="background:var(--g4)"></i>60\u201364</span><span><i style="background:var(--risk-bg);border:1px solid var(--risk)"></i>under 60</span><span><i style="border:1px dashed var(--line-2)"></i>in progress</span></div>`}>
    <div class="scroll"><div class="heat" style=${`grid-template-columns:160px repeat(${c.modules.length}, minmax(52px, 1fr))`} role="table" aria-label="Module learnability by learner">
      <span></span>${c.modules.map((m, i) => html`<span class=${'h' + (mark === i ? ' hi' : '')} title=${m.name}>M${i + 1}</span>`)}
      ${rows.map(x => html`<a class="nm" href=${H(R.learner(c.id, x.id))} style=${x.focus ? 'font-weight:700' : ''}>${x.name}</a>${x.mods.map(m => { const [bg, fg] = heat(m.done ? m.learn : null); return m.done ? html`<a class=${'c num' + (mark === m.i ? ' hi-col' : '')} href=${H(R.module(c.id, x.id, m.n))} style=${`background:${bg};color:${fg}`} aria-label=${`${x.name}, M${m.n}: ${f1(m.learn)}`}>${f0(m.learn)}</a>` : html`<a class="c wip num" href=${H(R.module(c.id, x.id, m.n))} aria-label=${`${x.name}, M${m.n}: ${m.pct}% done`}>${m.pct ? m.pct + '%' : ''}</a>`; })}`)}
      <span class="xs muted" style="align-self:center;font-weight:600">Cohort average</span>${c.modAvg.map((m, i) => html`<span class=${'xs num' + (mark === i ? ' h hi' : '')} style="text-align:center;color:var(--body);padding-top:6px">${m.avg == null ? '\u2014' : f1(m.avg)}</span>`)}
    </div></div><p class="note" style="margin-top:10px">A module is scored when all its activities are done; empty dashed cells are not started. Click a cell to open that module for that person.</p></${Block}>`;
};

const LearnerNumbers = ({ c, x }) => html`<${Stats}>
    <${Stat} label="Learnability" value=${f1(x.learn)} sub=${`Cohort median ${f1(c.learnMedian)}`} info="learn" />
    <${Stat} label="Effectiveness" value=${f1(x.eff)} sub=${`What ${first(x)} builds`} info="eff" />
    <${Stat} label="Communication" value=${f1(x.comm)} sub=${`How ${first(x)} explains`} info="comm" />
    <${Stat} label="Progress" value=${x.progress + '%'} sub=${`${x.fin.length} of ${c.modules.length} modules finished`} info="progress" left=${true} />
  </${Stats}>`;

const LearnerChart = ({ x }) => html`<${Block} title="Module by module" right=${html`<${ChartKey} />`}><${ModuleChart} x=${x} /><p class="note">${W.learn.eff * 100}% effectiveness + ${W.learn.comm * 100}% communication = learnability, per module.${x.mods.some(m => !m.done) ? ` Still in progress: ${x.mods.filter(m => !m.done && m.pct).map(m => `M${m.n}`).join(', ')}.` : ''} Click a module to open it.</p></${Block}>`;

const evidence = (c, x) => {
  const worst = [...x.fin].sort((a, b) => a.learn - b.learn)[0], best = [...x.fin].sort((a, b) => b.learn - a.learn)[0];
  const strong = [...x.fin].sort((a, b) => b.tech - a.tech)[0];
  const sc = [...strong.conc].sort((a, b) => b.well / b.n - a.well / a.n)[0], wc = [...worst.conc].sort((a, b) => (a.well - a.missed) / a.n - (b.well - b.missed) / b.n)[0];
  return { worst, best, strong, sc, wc };
};
const StrengthsGaps = ({ c, x }) => {
  const { worst, best, strong, sc, wc } = evidence(c, x);
  return html`<div class="two">
    <${Block} title="Strengths" right=${html`<${Src} k="w" />`}>
      <a class="ev" href=${H(R.module(c.id, x.id, best.n))}>Best module is M${best.n}, ${best.name}, at ${f1(best.learn)}.<span>Open module \u2192</span></a>
      <a class="ev" href=${H(R.interview(c.id, x.id, strong.n))}>Answers well on ${sc.name.toLowerCase()}: ${sc.well} of ${sc.n} questions answered well in M${strong.n}.<span>See answers \u2192</span></a>
      <a class="ev" href=${H(R.code(c.id, x.id, best.n))}>Security graded ${best.grades.sec} and maintainability ${best.grades.main} in M${best.n}.<span>See code \u2192</span></a>
    </${Block}>
    <${Block} title="Gaps" right=${html`<${Src} k="w" />`}>
      <a class="ev" href=${H(R.interview(c.id, x.id, worst.n))}>${wc.name}: ${wc.partial + wc.missed} of ${wc.n} answers partial or missed in M${worst.n}.<span>See answers \u2192</span></a>
      <a class="ev" href=${H(R.code(c.id, x.id, worst.n))}>${worst.total - worst.passed} of ${worst.total} test scenarios not handled in M${worst.n}.<span>See scenarios \u2192</span></a>
      <a class="ev" href=${H(R.code(c.id, x.id, worst.n))}>Reliability graded ${worst.grades.rel} in M${worst.n}.<span>See why \u2192</span></a>
    </${Block}></div>`;
};
const ByModule = ({ c, x }) => html`<${Block} title="Every number, by module" right=${html`<span class="note">AI code kept is <${Src} k="m" />, the rest <${Src} k="j" /></span>`}>
  <div class="scroll"><table style="min-width:880px"><thead><tr><th>Module</th><th>Learnability</th><th>Effectiveness</th><th>Communication</th><th>Interview</th><th>AI code kept</th><th>Code quality</th></tr></thead><tbody>
    ${x.fin.map(m => html`<tr class="go" onClick=${e => { if (!e.target.closest('a')) go(R.module(c.id, x.id, m.n)); }}><td><a href=${H(R.module(c.id, x.id, m.n))}><b>M${m.n}</b> ${m.name}</a></td><td class="num" style="font-weight:600">${f1(m.learn)}</td><td class="num">${f1(m.eff)}</td><td class="num">${f1(m.comm)}</td><td class="num"><a href=${H(R.interview(c.id, x.id, m.n))}>${f0(m.ivAll)}</a></td><td class="num" style=${m.ai >= 95 ? 'color:var(--risk);font-weight:600' : ''}>${m.ai}%</td><td style="white-space:nowrap"><${Grade} g=${m.grades.rel} label="Reliability" /> <${Grade} g=${m.grades.main} label="Maintainability" /> <${Grade} g=${m.grades.sec} label="Security" /></td></tr>`)}</tbody></table></div>
  <p class="note" style="margin-top:10px">R reliability · M maintainability · S security. A low grade is shown where it happened, never averaged away.</p></${Block}>`;

const AiHabits = ({ x }) => html`<div class="two" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1fr)">
  <${Block} title="AI-written code kept without edits" right=${html`<${Src} k="m" />`}><${AiChart} x=${x} /><p class="note"><span style="display:inline-block;width:12px;height:12px;background:var(--risk-bg);border:1px solid var(--risk);vertical-align:-2px;margin-right:6px"></span>90% and above: worth asking for a walkthrough of the code.</p></${Block}>
  <${Block} title="Prompt quality, out of 5" right=${html`<${Src} k="j" />`}>${x.fin.map(m => html`<div style="display:grid;grid-template-columns:34px minmax(0,1fr) 34px;gap:10px;align-items:center;padding:8px 0"><b class="xs">M${m.n}</b><span class="bar w" style="width:100%"><span style=${`width:${m.promptQ * 20}%`}></span></span><span class="num xs" style="text-align:right">${m.promptQ.toFixed(1)}</span></div>`)}<p class="note" style="margin-top:6px">How clearly prompts state the goal, limits and checks.</p></${Block}></div>`;

const ModuleSum = ({ c, x, m }) => {
  const avg = c.modAvg[m.i], mine = x.fin.map(f => f.learn);
  const rows = W.eff.map(([k, t, w, s]) => ({ t, w, s, v: m.sig[k], shown: k === 'scen' ? `${m.passed} of ${m.total}` : k === 'tasks' ? `${m.tasksDone} of ${m.tasks}` : ['rel', 'main', 'sec'].includes(k) ? `Grade ${m.grades[k]}` : `Rated ${m.sig[k]}` }));
  return html`<${Block} title=${`How ${f1(m.learn)} is made`} right=${html`<a class="xs" href=${H(R.scores)}>Scoring guide</a>`}>
      <div class="eq"><div class="main"><span>Learnability</span><b class="num">${f1(m.learn)}</b></div><em>=</em><div><span>${W.learn.eff * 100}% \u00d7 Effectiveness</span><b class="num">${f1(m.eff)}</b></div><em>+</em><div><span>${W.learn.comm * 100}% \u00d7 Communication</span><b class="num">${f1(m.comm)}</b></div></div>
      <div class="facts" style="margin-top:14px"><div><b>vs ${first(x)}'s other modules</b>${Math.min(...mine) === m.learn ? 'Lowest' : Math.max(...mine) === m.learn ? 'Highest' : 'In the middle'} of ${x.fin.length}, range ${f1(Math.min(...mine))} to ${f1(Math.max(...mine))}</div><div><b>vs the cohort on M${m.n}</b>${m.learn >= avg.avg ? 'Above' : 'Below'} the average of ${f1(avg.avg)} across ${avg.n} learners</div><div><b>Communication comes from</b>The M${m.n} interview, ${f1(m.comm)}</div></div></${Block}>
    <${Block} title=${`Effectiveness ${f1(m.eff)}, signal by signal`} note="Each signal scores 0 to 100, then counts for its weight">
      <div class="scroll"><table style="min-width:720px"><thead><tr><th>Signal</th><th>Source</th><th>Result</th><th>Score</th><th>Weight</th><th>Points</th></tr></thead><tbody>
        ${rows.map(r => html`<tr><td>${r.t}</td><td><${Src} k=${r.s} /></td><td class="muted">${r.shown}</td><td><span class="cb"><span class="bar w"><span style=${`width:${r.v}%;${r.v < 50 ? 'background:var(--risk)' : ''}`}></span></span><span class="num">${r.v}</span></span></td><td class="num">${r.w}%</td><td class="num" style="font-weight:600">${(Math.round((r.w * r.v) / 10) / 10).toFixed(1)}</td></tr>`)}
        <tr class="total"><td colspan="4">Effectiveness</td><td class="num">100%</td><td class="num">${f1(m.eff)}</td></tr></tbody></table></div>
      <p class="note" style="margin-top:10px">Test scenarios are judged by AI reading the code; they are not run.</p></${Block}>`;
};

const Activities = ({ c, x, m }) => {
  const mod = c.modules[m.i];
  const acts = [['Reading', mod.concepts[0]], ['Reading', mod.concepts[1]], ['Reading', mod.concepts[3]], ['Video', `${mod.concepts[2]}, step by step`], ['Video', `Debugging: ${mod.concepts[4].toLowerCase()}`], ['Quiz', `${mod.name} check`], ['Coding task', mod.name], ['Interview', `${mod.name} interview`]];
  const k = m.done ? acts.length : Math.round((acts.length * m.pct) / 100);
  return html`<${Block} title="What was done in this module" note=${`${k} of ${acts.length} activities`}><div class="scroll"><table style="min-width:620px"><thead><tr><th>Type</th><th>Activity</th><th>Result</th><th></th></tr></thead><tbody>
    ${acts.map((a, j) => html`<tr><td class="muted">${a[0]}</td><td>${a[1]}</td><td>${j >= k ? html`<span class="tag plain muted">Not started</span>` : a[0] === 'Quiz' ? `${m.quiz} of 10 correct` : a[0] === 'Coding task' ? `Done · ${plural(m.commits, 'commit')}` : a[0] === 'Interview' ? 'Done · 28 scored questions' : 'Done'}</td><td style="text-align:right">${m.done && a[0] === 'Coding task' ? html`<a href=${H(R.code(c.id, x.id, m.n))}>Open code</a>` : m.done && a[0] === 'Interview' ? html`<a href=${H(R.interview(c.id, x.id, m.n))}>Open interview</a>` : ''}</td></tr>`)}</tbody></table></div><p class="note" style="margin-top:10px">Quizzes are context only; they do not feed learnability.</p></${Block}>`;
};

const CodeView = ({ c, x, m, focus }) => {
  const [only, setOnly] = useState(!!focus && m.scenOk.some(v => !v));
  const mod = c.modules[m.i], fail = m.scenOk.filter(v => !v).length;
  const taskOf = j => `T${mod.tmap ? mod.tmap[j] : Math.min(m.tasks, 1 + Math.floor((j * m.tasks) / m.total))}`;
  const list = mod.scen.map((s, j) => ({ s, j, ok: m.scenOk[j] })).filter(r => !only || !r.ok);
  return html`<${Stats}>
      <${Stat} label=${html`Test scenarios <${Src} k="j" />`} value=${m.passed} unit=${'of ' + m.total} sub=${`${fail} not handled`} />
      <${Stat} label=${html`Tasks done <${Src} k="m" />`} value=${m.tasksDone} unit=${'of ' + m.tasks} sub=${m.tasksDone < m.tasks ? `Task ${m.tasksDone + 1} unfinished` : 'All finished'} />
      <${Stat} label=${html`AI code kept unedited <${Src} k="m" />`} value=${html`<span style=${m.ai >= 90 ? 'color:var(--risk)' : ''}>${m.ai}%</span>`} sub=${`${m.kept} of ${m.suggestions} suggestions`} />
      <${Stat} label=${html`Prompt quality <${Src} k="j" />`} value=${m.promptQ.toFixed(1)} unit="/ 5" sub=${`${m.prompts} prompts`} /></${Stats}>
    <div class="two" style="grid-template-columns:minmax(0,1.7fr) minmax(0,1fr)">
      <${Block} title=${`The ${m.total} test scenarios`} right=${html`<div class="seg"><button type="button" class=${!only ? 'on' : ''} onClick=${() => setOnly(false)}>All ${m.total}</button><button type="button" class=${only ? 'on' : ''} onClick=${() => setOnly(true)}>Not handled ${fail}</button></div>`}>
        <div class="scroll"><table style="min-width:520px"><tbody>${list.map(r => html`<tr><td class="muted xs" style="width:36px">${taskOf(r.j)}</td><td>${r.s}<div class="xs muted">${m.why[r.j] || (r.ok ? 'The code covers this case.' : 'No handling for this case was found.')}</div></td><td style="text-align:right">${r.ok ? html`<span class="tag ok">Handled</span>` : html`<span class="tag bad">Not handled</span>`}</td></tr>`)}</tbody></table></div></${Block}>
      <${Block} title="Code quality" right=${html`<${Src} k="j" />`}>${[['rel', 'Reliability'], ['main', 'Maintainability'], ['sec', 'Security']].map(([k, t]) => html`<div class="gr"><span class=${'grade ' + m.grades[k]}>${m.grades[k]}</span><div><b class="s">${t}</b><p class="xs muted">${GRADE_WHY[k][m.grades[k]]}</p></div></div>`)}
        <div class="gr"><span class="grade C" style="font-size:15px">${m.sig.pr}</span><div><b class="s">PR hygiene</b><p class="xs muted">${plural(m.commits, 'commit')}; ${m.sig.pr >= 75 ? 'clear messages and a description of the change.' : 'short messages, no description of the change.'}</p></div></div></${Block}></div>
    <p class="note">AI cost, model names and internal labels are not shown to clients.</p>`;
};

const InterviewView = ({ c, x, m }) => {
  const mod = c.modules[m.i];
  const tot = m.conc.reduce((t, k) => ({ well: t.well + k.well, partial: t.partial + k.partial, missed: t.missed + k.missed }), { well: 0, partial: 0, missed: 0 });
  const sorted = [...m.conc].sort((a, b) => (a.well - a.missed) / a.n - (b.well - b.missed) / b.n), best = sorted[sorted.length - 1], worst = sorted[0];
  const answers = m.answers || [[best.name, mod.qs[0], 'well', 'A clear answer with an example from their own task.'], [sorted[2].name, mod.qs[1], 'partial', 'The main idea is right, but one important case was missed.'], [worst.name, mod.qs[2], worst.missed ? 'missed' : 'partial', worst.missed ? 'The answer did not match how the code behaves.' : 'Right in outline, vague in practice.']];
  const word = { well: 'Well', partial: 'Partial', missed: 'Missed' }, cls = { well: 'ok', partial: 'watch', missed: 'bad' };
  const asked = 29 + (m.interrupted ? 1 : 0);
  return html`<${Block} title=${`How ${f0(m.ivAll)} is made`} right=${html`<${Src} k="j" />`}>
      <div class="eq"><div class="main"><span>Interview overall</span><b class="num">${f0(m.ivAll)}</b></div><em>=</em><div><span>Technical</span><b class="num">${f0(m.tech)}</b><span>${W.tech.concept * 100}% concepts ${m.concept} · ${W.tech.apply * 100}% application ${m.apply}</span></div><em>and</em><div><span>Communication</span><b class="num">${f0(m.comm)}</b><span>${W.comm.clarity * 100}% clarity ${m.clarity} · ${W.comm.term * 100}% right terms ${m.term}</span></div></div>
      <p class="note" style="margin-top:12px">Overall is the average of the two: (${f1(m.tech)} + ${f1(m.comm)}) \u00f7 2 = ${f1(m.ivAll)}. The communication score feeds M${m.n} learnability.</p></${Block}>
    <${Block} title="By concept, weakest first" right=${html`<div class="legend"><span><i style="background:var(--g1)"></i>Well ${tot.well}</span><span><i style="background:var(--g4)"></i>Partial ${tot.partial}</span><span><i style="background:var(--risk)"></i>Missed ${tot.missed}</span></div>`}>
      ${sorted.map(k => html`<div class="conc"><span>${k.name}</span><div class="stack3" role="img" aria-label=${`${k.well} well, ${k.partial} partial, ${k.missed} missed`}><span style=${`width:${(100 * k.well) / k.n}%;background:var(--g1)`}></span><span style=${`width:${(100 * k.partial) / k.n}%;background:var(--g4)`}></span><span style=${`width:${(100 * k.missed) / k.n}%;background:var(--risk)`}></span></div><span class="xs muted">${k.well} well · ${k.partial} partial · ${k.missed} missed</span></div>`)}</${Block}>
    <div class="two" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1fr)">
      <${Block} title="Three answers, in their words" note="3 of 28 scored questions">
        ${answers.map(([cn, q, r, why], j) => html`<div class="qa"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><b>Q${[7, 12, 18][j]}</b><span class="xs muted">${cn}</span><span class=${'tag ' + cls[r]}>${word[r]}</span></div><span>${q}</span><span class="xs muted">${why}</span></div>`)}
        <div class="qa muted"><div style="display:flex;gap:10px;align-items:center"><b>${m.interrupted ? `Q${asked - 1}, Q${asked}` : `Q${asked}`}</b><span class="tag plain">Not scored</span></div><span class="xs">${m.interrupted ? 'A reconnect after a dropped connection, and the wrap-up.' : 'The closing wrap-up.'} Shown, but never scored.</span></div></${Block}>
      <${Block} title="Session" right=${html`<${Src} k="m" />`}><div class="s" style="display:flex;flex-direction:column;gap:10px">
        <div style="display:flex;justify-content:space-between"><span class="muted">Questions asked</span><b>${asked}, 28 scored</b></div>
        <div style="display:flex;justify-content:space-between"><span class="muted">Interruptions</span><b>${m.interrupted ? `1, at Q${asked - 1}` : 'None'}</b></div>
        <div style="display:flex;justify-content:space-between"><span class="muted">Camera on throughout</span><b>Yes</b></div>
        <p class="xs muted" style="border-top:1px solid var(--line);padding-top:10px">${m.answers ? 'The missed answer on a missing setting matches the unhandled test scenario in the code.' : m.scenOk.every(Boolean) ? 'Consistent with the code: every test scenario is handled.' : `Check against the code: ${m.total - m.passed} test scenarios are not handled.`} <a href=${H(R.code(c.id, x.id, m.n))}>Open code</a></p></div></${Block}></div>`;
};

const Actions = ({ c, x }) => {
  const n = first(x), { worst } = evidence(c, x), hot = x.mods.filter(m => m.ai != null && m.ai >= 95);
  const commBest = [...c.ranked].sort((a, b) => b.comm - a.comm)[0];
  const todo = [];
  if (hot.length) todo.push([`Ask ${n} to walk through the M${hot[0].n} code for 10 minutes, with the AI assistant closed.`, `${hot[0].ai}% of AI code was kept unedited in M${hot[0].n}.`]);
  if (x.eff - x.comm > 8 && commBest.id !== x.id) todo.push([`Pair ${n} with ${commBest.name} for the next interview practice.`, `${commBest.name} explains best in the cohort (${f1(commBest.comm)}).`]);
  if (['C', 'D'].includes(worst.grades.rel)) todo.push([`Review failure handling with ${n} before M${worst.n + 1 <= c.modules.length ? worst.n + 1 : worst.n} wraps up.`, `Reliability was graded ${worst.grades.rel} in M${worst.n}.`]);
  todo.push([c.status === 'done' ? `Use the exit report's follow-up plan in ${n}'s next one-to-one.` : x.progress >= c.plan + 10 ? 'No schedule change needed.' : x.progress < c.plan - 10 ? 'Agree a catch-up plan for the next two weeks.' : 'No schedule change needed.', `Progress ${x.progress}% against a plan of ${c.plan}%.`]);
  return html`<${Block} title="This week" right=${html`<${Src} k="w" />`}><ol class="acts-list">${todo.map(([t, why]) => html`<li><span>${t}<div class="xs muted" style="margin-top:2px">Because: ${why}</div></span></li>`)}</ol><p class="note" style="margin-top:8px">Written from the numbers in this story. Prompts for a conversation, not verdicts.</p></${Block}>`;
};

const level = v => (v >= 76 ? 4 : v >= 68 ? 3 : v >= 58 ? 2 : 1);
const nextModel = (c, x) => {
  const map = c.id === 'orion' ? [0, 1, 2, 3, 4, 5, 8, 7] : [0, 1, 2, 3, 4, 5, 6, 7];
  const rows = c.skills.map((s, j) => { const m = x.mods[map[j]]; const start = (x.a >= 0.72 && j % 3 !== 2) || j === 0 ? 2 : 1; return { s, start, now: m.done ? Math.max(start, level(m.learn)) : null }; });
  const met = rows.filter(r => r.now != null && r.now >= 3).length, gained = rows.reduce((t, r) => t + (r.now != null ? r.now - r.start : 0), 0);
  const sd = Math.sqrt(mean(x.fin.map(m => (m.learn - x.learn) ** 2)) || 0);
  const parts = x.fin.length ? [['Velocity', 'How fast skill levels rise', Math.round(Math.min(95, 40 + gained * 4))], ['Application', 'Uses new skills in untaught tasks', Math.round(x.eff)], ['Consistency', 'Steady quality, few dips', Math.round(Math.max(30, 100 - sd * 6))], ['Independence', 'Works without leaning on AI', Math.round(Math.max(20, 100 - mean(x.ais) * 0.5))]] : [];
  return { rows, met, gained, parts, low: parts.length ? [...parts].sort((a, b) => a[2] - b[2])[0] : null };
};
const NextView = ({ c, x }) => {
  const { rows, met, gained, parts } = nextModel(c, x);
  return html`<${Stats}><${Stat} label="Role readiness" value=${met} unit=${`of ${c.skills.length} skills at target`} sub="0 at entry" /><${Stat} label="Levels gained" value=${'+' + gained} sub=${`Across ${rows.filter(r => r.now != null).length} assessed skills`} /><${Stat} label="Learnability, new model" value=${parts.length ? f1(r1(mean(parts.map(p => p[2])))) : '\u2014'} sub="Average of four visible parts" /></${Stats}>
    <${Block} title=${`Skills against the target level for ${c.role}`} right=${html`<div class="legend"><span><i style="background:var(--g4)"></i>At entry</span><span><i style="background:var(--g1)"></i>Gained</span><span><i style="box-shadow:inset 0 0 0 2px var(--accent)"></i>Target L3</span></div>`}>
      <div class="skill xs muted" style="border:0;padding-top:0"><span></span><div class="lv" style="text-align:center"><b>L1</b><b>L2</b><b>L3</b><b>L4</b><b>L5</b></div><span></span><span></span></div>
      ${rows.map(r => html`<div class="skill"><span class="s">${r.s}</span><div class="lv" role="img" aria-label=${`${r.s}: ${r.now ? `L${r.start} to L${r.now}` : `L${r.start}, in progress`}`}>${[1, 2, 3, 4, 5].map(l => html`<span class=${l === 3 ? 't' : ''} style=${`background:${(r.now || r.start) >= l ? (l > r.start ? 'var(--g1)' : 'var(--g4)') : 'var(--g5)'}`}></span>`)}</div><span class="xs muted">${r.now ? `L${r.start} \u2192 L${r.now}` : `L${r.start}, in progress`}</span>${r.now == null ? html`<span class="tag plain">Not assessed yet</span>` : r.now >= 3 ? html`<span class="tag ok">At target</span>` : html`<span class="tag watch">Below target</span>`}</div>`)}</${Block}>
    ${parts.length > 0 && html`<${Block} title="Learnability in four parts" note="Proposed model; weights to be agreed"><div class="parts">${parts.map(([t, d, v]) => html`<div><div style="display:flex;justify-content:space-between;align-items:baseline"><b>${t}</b><b class="v num" style=${v < 60 ? 'color:var(--risk)' : ''}>${v}</b></div><span class="bar w" style="width:100%"><span style=${`width:${v}%;${v < 60 ? 'background:var(--risk)' : ''}`}></span></span><span class="xs muted">${d}</span></div>`)}</div></${Block}>`}`;
};

// ---------- the story: one question per screen ----------
const c0 = COHORTS[0], F = FOCUS, M5 = F.mods[4];
const ACTS = ['The portfolio', 'The cohort', 'One learner', 'The evidence', 'What to do'];
const CH = [
  { act: 0, q: 'Is our upskilling working?', a: () => portfolioAnswer(), body: p => html`<${PortfolioView} role=${p.role} />`, more: [R.overview, 'Open the overview'] },
  { act: 1, q: `Is ${c0.cohort} on schedule?`, a: () => pulseAnswer(c0), body: () => html`<${Pulse} c=${c0} />`, more: [R.cohort(c0.id), `Open ${c0.cohort}`] },
  { act: 1, q: 'Who needs attention this week?', a: () => { const k = counts(c0); return html`<b>${k.behind.length + k.watch.length} people.</b> ${[...k.behind, ...k.watch].map(x => `${first(x)}: ${x.status.short[0].toLowerCase() + x.status.short.slice(1)}`).join('; ')}.`; }, body: () => html`<${Attention} c=${c0} />`, more: [R.learners(c0.id), 'See all learners'] },
  { act: 1, q: 'Who builds well, and who explains well?', a: () => scatterAnswer(c0), body: () => html`<${Scatter} c=${c0} />`, more: [R.cohort(c0.id), `Open ${c0.cohort}`] },
  { act: 1, q: 'Which module is the cohort finding hardest?', a: () => heatAnswer(c0), body: () => html`<${Heatmap} c=${c0} mark=${bestWorst(c0)[1].i} />`, more: [R.cohort(c0.id), `Open ${c0.cohort}`] },
  { act: 2, q: `How is ${first(F)} doing?`, a: () => learnerAnswer(c0, F), body: () => html`<${LearnerNumbers} c=${c0} x=${F} /><${LearnerChart} x=${F} />`, more: [R.learner(c0.id, F.id), `Open ${first(F)}'s profile`] },
  { act: 2, q: 'Where is she strong, and where is she weak?', a: () => { const e = evidence(c0, F); return html`Strongest in <b>M${e.best.n}</b> (${f1(e.best.learn)}); weakest in <b>M${e.worst.n}</b> (${f1(e.worst.learn)}), where reliability was graded ${e.worst.grades.rel} and ${e.worst.total - e.worst.passed} test scenarios were missed.`; }, body: () => html`<${StrengthsGaps} c=${c0} x=${F} /><${ByModule} c=${c0} x=${F} />`, more: [R.learner(c0.id, F.id), `Open ${first(F)}'s profile`] },
  { act: 2, q: 'How does she use AI?', a: () => aiAnswer(F), body: () => html`<${AiHabits} x=${F} />`, more: [R.learner(c0.id, F.id), `Open ${first(F)}'s profile`] },
  { act: 3, q: `Why is M${M5.n} her lowest score?`, a: () => html`Effectiveness was <b>${f1(M5.eff)}</b>: ${M5.passed} of ${M5.total} test scenarios handled, ${M5.tasksDone} of ${M5.tasks} tasks done, and reliability graded ${M5.grades.rel}. Communication held up at ${f1(M5.comm)}.`, body: () => html`<${ModuleSum} c=${c0} x=${F} m=${M5} />`, more: [R.module(c0.id, F.id, M5.n), `Open M${M5.n}`] },
  { act: 3, q: 'What does her code show?', a: () => html`The main path works and is secure. <b>${M5.total - M5.passed} cases are not handled</b>, two of them because task 3 is unfinished, and every AI suggestion was kept without edits.`, body: () => html`<${CodeView} c=${c0} x=${F} m=${M5} focus=${true} />`, more: [R.code(c0.id, F.id, M5.n), 'Open the submission'] },
  { act: 3, q: 'What did she say in the interview?', a: () => html`Solid on dependency injection, shaky on settings. <b>Her one missed answer matches the gap in her code</b>: what happens when a required setting is missing.`, body: () => html`<${InterviewView} c=${c0} x=${F} m=${M5} />`, more: [R.interview(c0.id, F.id, M5.n), 'Open the interview'] },
  { act: 4, q: 'What should her manager do this week?', a: () => html`Three small things: a code walkthrough without AI, interview practice with the cohort's best explainer, and a review of failure handling. <b>No schedule change is needed.</b>`, body: () => html`<${Actions} c=${c0} x=${F} />`, more: [R.reports, 'Open reports'] },
  { act: 4, q: 'What changes in Phase 2?', a: () => { const n = nextModel(c0, F); return html`Every skill gets a level against the target role. ${first(F)} is at target on <b>${n.met} of ${c0.skills.length}</b> skills, and the new learnability shows her real gap: <b>${n.low[0].toLowerCase()}</b>.`; }, body: () => html`<${NextView} c=${c0} x=${F} />`, more: [R.next(c0.id, F.id), 'Open the Phase 2 view'] }
];

const StoryBar = ({ n }) => {
  const total = CH.length, act = CH[n - 1].act;
  const byAct = ACTS.map((t, i) => ({ t, ch: CH.map((c, j) => ({ ...c, j })).filter(c => c.act === i) }));
  return html`<div class="story"><div class="in">
    <div class="acts" style=${`grid-template-columns:${byAct.map(a => `${a.ch.length}fr`).join(' ')}`}>${byAct.map((a, i) => html`<div class=${'act' + (i === act ? ' on' : '')}><span>${a.t}</span><div class="ticks">${a.ch.map(c => html`<a href=${H(R.story(c.j + 1))} class=${c.j + 1 === n ? 'on' : c.j + 1 < n ? 'done' : ''} aria-label=${`Chapter ${c.j + 1}: ${c.q}`} aria-current=${c.j + 1 === n ? 'step' : null}></a>`)}</div></div>`)}</div>
    <div class="row"><span class="pos">Chapter ${n} of ${total} · use \u2190 \u2192 keys</span><span class="nav"><button type="button" class="btn line" disabled=${n === 1} onClick=${() => go(R.story(n - 1))}>\u2190 Back</button>${n < total ? html`<button type="button" class="btn" onClick=${() => go(R.story(n + 1))}>Next \u2192</button>` : html`<a class="btn" href=${H(R.overview)}>Explore freely</a>`}</span></div></div></div>`;
};

const Story = ({ n, role }) => {
  const ch = CH[n - 1], nx = CH[n];
  useEffect(() => {
    const k = e => { if (e.target.closest('input,select,textarea')) return; if (e.key === 'ArrowRight' && n < CH.length) go(R.story(n + 1)); if (e.key === 'ArrowLeft' && n > 1) go(R.story(n - 1)); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [n]);
  return html`<${StoryBar} n=${n} /><div class="page" style="margin-top:28px">
    <header class="ph"><div class="t"><span class="eyebrow">${ACTS[ch.act]} · Chapter ${n}</span><h1 class="chapter-q">${ch.q}</h1></div><a class="btn line" href=${H(ch.more[0])}>${ch.more[1]}</a></header>
    <p class="answer">${ch.a()}</p>
    ${ch.body({ role })}
    ${nx ? html`<a class="next" href=${H(R.story(n + 1))}><span><small>Next question · ${ACTS[nx.act]}</small><b>${nx.q}</b></span><span class="arr">\u2192</span></a>` : html`<a class="next" href=${H(R.overview)}><span><small>End of the story</small><b>Explore any cohort, learner or module freely</b></span><span class="arr">\u2192</span></a>`}
    <${Sample} /></div>`;
};

// ---------- free pages: same pieces, same order ----------
const Overview = ({ role }) => {
  const hr = new Date().getHours(), part = hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening';
  return html`<div class="page"><${Head} eyebrow="Overview" title=${`Good ${part}, ${CLIENT.people[role].name.split(' ')[0]}`} sub=${`Upskilling at ${CLIENT.name} · updated ${CLIENT.updated}`}><a class="btn" href=${H(R.story(1))}>Play the story</a></${Head}>
    <${Section} q="Is our upskilling working?" a=${portfolioAnswer()}><${PortfolioView} role=${role} /></${Section}>
    <${Section} q="Who needs attention this week?" a=${html`From ${c0.cohort}, the cohort still in progress.`}><${Attention} c=${c0} /></${Section}><${Sample} /></div>`;
};
const CohortPage = ({ c, role }) => {
  const live = c.status === 'active', b = bands(c);
  return html`<div class="page"><${Crumbs} items=${[['Overview', R.overview], [c.cohort]]} />
    <${Head} eyebrow=${live ? 'Cohort · in progress' : 'Cohort · completed'} title=${c.cohort} sub=${`${c.program} · ${plural(c.people.length, 'learner')} · ${c.start} to ${c.end}`}>${role === 'admin' && html`<a class="btn line" href=${H(R.learners(c.id))}>All learners</a>`}<a class="btn" href=${H(R.reports)}>${live ? 'Progress report' : 'Exit reports'}</a></${Head}>
    ${live ? html`<${Section} q="Is it on schedule?" a=${pulseAnswer(c)}><${Pulse} c=${c} /></${Section}><${Section} q="Who needs attention this week?"><${Attention} c=${c} /></${Section}>`
      : html`<${Section} q="How did it finish?" a=${html`<b>${b.T + b.P} of ${c.people.length}</b> Progressed or better: ${b.T} Transformed, ${b.P} Progressed, ${b.I} Incomplete.`}><${Stats}><${Stat} label="Transformed" value=${b.T} /><${Stat} label="Progressed" value=${b.P} /><${Stat} label="Incomplete" value=${b.I} /><${Stat} label="Median learnability" value=${f1(c.learnMedian)} info="learn" left=${true} /></${Stats}></${Section}>`}
    <${Section} q="Who builds well, and who explains well?" a=${scatterAnswer(c)}><${Scatter} c=${c} /></${Section}>
    <${Section} q="Which module is hardest?" a=${heatAnswer(c)}><${Heatmap} c=${c} mark=${bestWorst(c)[1].i} /></${Section}><${Sample} /></div>`;
};
const COLS = [['rank', '#'], ['name', 'Learner'], ['status', 'Status', 'status'], ['progress', 'Progress', 'progress'], ['learn', 'Learnability', 'learn'], ['eff', 'Effectiveness', 'eff'], ['comm', 'Communication', 'comm'], ['seen', 'Last active']];
const LearnersPage = ({ c }) => {
  const [q, setQ] = useState(''), [only, setOnly] = useState('all'), [sort, setSort] = useState(['learn', -1]);
  const sv = (x, k) => ({ rank: x.rank || 99, name: x.name, status: ['behind', 'watch', 'ok', 'done'].indexOf(x.status.k), progress: x.progress, learn: x.learn ?? -1, eff: x.eff ?? -1, comm: x.comm ?? -1, seen: x.idle }[k]);
  const k = counts(c), live = c.status === 'active';
  const filters = live ? [['all', `All ${c.people.length}`], ['ok', `On track ${k.ok}`], ['need', `Attention ${k.watch.length + k.behind.length}`]] : [['all', `All ${c.people.length}`]];
  let rows = c.people.filter(x => x.name.toLowerCase().includes(q.trim().toLowerCase()));
  if (only === 'ok') rows = rows.filter(x => x.status.k === 'ok'); if (only === 'need') rows = rows.filter(x => ['behind', 'watch'].includes(x.status.k));
  rows = [...rows].sort((a, b) => { const A = sv(a, sort[0]), B = sv(b, sort[0]); return (A < B ? -1 : A > B ? 1 : 0) * sort[1]; });
  const click = key => setSort(sort[0] === key ? [key, -sort[1]] : [key, ['name', 'rank', 'seen', 'status'].includes(key) ? 1 : -1]);
  return html`<div class="page"><${Crumbs} items=${[['Overview', R.overview], [c.cohort, R.cohort(c.id)], ['Learners']]} />
    <${Head} eyebrow="People" title=${`${c.cohort} learners`} sub=${`${plural(c.people.length, 'learner')}, ranked only within this cohort`}><button type="button" class="btn line" onClick=${() => copyCsv(c)}>Copy as CSV</button></${Head}>
    <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center"><label class="sr" for="q">Search a learner</label><input id="q" class="field" type="search" placeholder="Search a learner" style="min-width:240px" value=${q} onInput=${e => setQ(e.target.value)} />
      ${filters.length > 1 && html`<div class="seg">${filters.map(([key, t]) => html`<button type="button" class=${only === key ? 'on' : ''} aria-pressed=${only === key} onClick=${() => setOnly(key)}>${t}</button>`)}</div>`}</div>
    <div class="block" style="padding:4px 12px"><div class="scroll"><table style="min-width:900px"><thead><tr>${COLS.map(([key, t, info]) => html`<th aria-sort=${sort[0] === key ? (sort[1] > 0 ? 'ascending' : 'descending') : 'none'}><button type="button" onClick=${() => click(key)}>${t}${sort[0] === key ? (sort[1] > 0 ? ' \u2191' : ' \u2193') : ''}</button>${info && html` <${Info} k=${info} left=${true} />`}</th>`)}</tr></thead>
      <tbody>${rows.map(x => html`<tr class="go" onClick=${e => { if (!e.target.closest('a')) go(R.learner(c.id, x.id)); }}><td class="muted num">${x.rank || '\u2014'}</td><td><a href=${H(R.learner(c.id, x.id))} style="text-decoration:none"><${Who} x=${x} sub=${`${x.role}, ${plural(x.years, 'year')}`} /></a></td>
        <td><${Tag} x=${x} />${live && x.status.short && html`<div class="xs" style="margin-top:4px;color:var(--muted)">${x.status.short}</div>`}</td><td><span class="cb"><${Bar} v=${x.progress} /><span class="num">${x.progress}%</span></span></td>
        <td class="num" style="font-weight:600">${x.learn == null ? html`<span class="muted" style="font-weight:400">Not ranked yet</span>` : f1(x.learn)}</td><td class="num">${f1(x.eff)}</td><td class="num">${f1(x.comm)}</td><td class="muted s" style="white-space:nowrap">${x.lastSeen}</td></tr>`)}
        ${rows.length === 0 && html`<tr><td colspan="8" class="empty">No learner matches.</td></tr>`}</tbody></table></div></div>
    <p class="note">Learnability = ${W.learn.eff * 100}% effectiveness + ${W.learn.comm * 100}% communication. The cohort average (${f1(c.learnAvg)}) uses the ${c.ranked.length} ranked learners; anyone without a finished module is listed, not hidden.</p><${Sample} /></div>`;
};
const LearnerPage = ({ c, x }) => html`<div class="page"><${Crumbs} items=${[['Overview', R.overview], [c.cohort, R.cohort(c.id)], ['Learners', R.learners(c.id)], [x.name]]} />
  <${Head} eyebrow="Learner" title=${x.name} sub=${`${x.role}, ${plural(x.years, 'year')} · ${c.cohort}${x.rank ? ` · rank ${x.rank} of ${x.of}` : ''}`}><${Tag} x=${x} />${x.fin.length > 0 && html`<a class="btn line" href=${H(R.next(c.id, x.id))}>Phase 2 view</a>`}</${Head}>
  <${Section} q=${`How is ${first(x)} doing?`} a=${learnerAnswer(c, x)}>${x.fin.length ? html`<${LearnerNumbers} c=${c} x=${x} /><${LearnerChart} x=${x} />` : html`<${Stats}><${Stat} label="Progress" value=${x.progress + '%'} sub=${`${x.acts} of ${x.totalActs} activities`} info="progress" /><${Stat} label="Last active" value=${x.lastSeen.split(',')[0]} sub=${x.status.why || ''} /></${Stats}>`}</${Section}>
  ${x.fin.length > 0 && html`<${Section} q="Where is the strength, and where is the gap?"><${StrengthsGaps} c=${c} x=${x} /><${ByModule} c=${c} x=${x} /></${Section}>
  <${Section} q=${`How does ${first(x)} use AI?`} a=${aiAnswer(x)}><${AiHabits} x=${x} /></${Section}>
  <${Section} q="What should the manager do this week?"><${Actions} c=${c} x=${x} /></${Section}>`}<${Sample} /></div>`;
const ModulePage = ({ c, x, m }) => {
  const prev = m.n > 1 ? R.module(c.id, x.id, m.n - 1) : null, nxt = m.n < c.modules.length ? R.module(c.id, x.id, m.n + 1) : null;
  return html`<div class="page"><${Crumbs} items=${[['Overview', R.overview], [c.cohort, R.cohort(c.id)], [x.name, R.learner(c.id, x.id)], ['M' + m.n]]} />
    <${Head} eyebrow=${m.done ? 'Module' : 'Module · in progress'} title=${`M${m.n} · ${m.name}`} sub=${`${x.name}${m.done ? ` · ${Math.floor(m.minutes / 60)} h ${m.minutes % 60} min hands-on` : ` · ${m.pct}% done`}`}>${prev && html`<a class="btn line" href=${H(prev)}>\u2190 M${m.n - 1}</a>`}${nxt && html`<a class="btn line" href=${H(nxt)}>M${m.n + 1} \u2192</a>`}</${Head}>
    ${m.done ? html`<${Section} q=${`How is the ${f1(m.learn)} made?`} a=${html`Effectiveness <b>${f1(m.eff)}</b> from the code, communication <b>${f1(m.comm)}</b> from the interview.`}><${ModuleSum} c=${c} x=${x} m=${m} /></${Section}>` : html`<${Section} q="Why is there no score yet?" a=${`A module is scored once every activity is done. ${m.pct}% is done.${m.ai != null ? ` The coding task is finished: ${m.ai}% of AI code was kept unedited.` : ''}`}></${Section}>`}
    <${Section} q="What was done?"><${Activities} c=${c} x=${x} m=${m} /></${Section}><${Sample} /></div>`;
};
const CodePage = ({ c, x, m }) => html`<div class="page"><${Crumbs} items=${[['Overview', R.overview], [c.cohort, R.cohort(c.id)], [x.name, R.learner(c.id, x.id)], ['M' + m.n, R.module(c.id, x.id, m.n)], ['Code']]} />
  <${Head} eyebrow="Evidence · code" title=${c.modules[m.i].name} sub=${`${x.name} · M${m.n} coding task · ${plural(m.commits, 'commit')}`}><a class="btn line" href=${H(R.interview(c.id, x.id, m.n))}>Interview \u2192</a></${Head}>
  <${Section} q="What does the code show?" a=${html`<b>${m.passed} of ${m.total}</b> test scenarios handled, ${m.tasksDone} of ${m.tasks} tasks done, ${m.ai}% of AI suggestions kept unedited.`}><${CodeView} c=${c} x=${x} m=${m} /></${Section}><${Sample} /></div>`;
const InterviewPage = ({ c, x, m }) => html`<div class="page"><${Crumbs} items=${[['Overview', R.overview], [c.cohort, R.cohort(c.id)], [x.name, R.learner(c.id, x.id)], ['M' + m.n, R.module(c.id, x.id, m.n)], ['Interview']]} />
  <${Head} eyebrow="Evidence · interview" title=${`${c.modules[m.i].name} interview`} sub=${`${x.name} · M${m.n} · AI interviewer`}><a class="btn line" href=${H(R.code(c.id, x.id, m.n))}>\u2190 Code</a></${Head}>
  <${Section} q="What was said?" a=${(() => { const s = [...m.conc].sort((a, b) => (a.well - a.missed) / a.n - (b.well - b.missed) / b.n); return html`Strongest on <b>${s[s.length - 1].name.toLowerCase()}</b>; weakest on <b>${s[0].name.toLowerCase()}</b>.`; })()}><${InterviewView} c=${c} x=${x} m=${m} /></${Section}><${Sample} /></div>`;
const NextPage = ({ c, x }) => { const n = nextModel(c, x); return html`<div class="page"><${Crumbs} items=${[['Overview', R.overview], [c.cohort, R.cohort(c.id)], [x.name, R.learner(c.id, x.id)], ['Phase 2 preview']]} />
  <${Head} eyebrow="Phase 2 preview · not live" title=${x.name} sub=${`On the proposed model · target role ${c.role}, L3 on every skill`}><a class="btn line" href=${H(R.learner(c.id, x.id))}>Today's view</a></${Head}>
  <${Section} q="How ready is this person for the role?" a=${html`At target on <b>${n.met} of ${c.skills.length}</b> skills.${n.low ? html` Weakest part of learnability: <b>${n.low[0].toLowerCase()}</b>.` : ''} Numbers on this page are illustrative.`}><${NextView} c=${c} x=${x} /></${Section}><${Sample} /></div>`; };

const Scores = () => html`<div class="page"><${Head} eyebrow="Reference" title="How scores work" sub="Every number in Analytics: what it is, how it is worked out, and what it is not." />
  <${Section} q="How do the numbers fit together?" a="One number per person at the top; every level below it can be opened, down to the code and the answers."><div class="block"><div class="ladder"><div>Learnability<small>one number per person</small></div><em>\u2192</em><div>Effectiveness ${W.learn.eff * 100}% + Communication ${W.learn.comm * 100}%<small>per module</small></div><em>\u2192</em><div>Signals<small>${W.eff.length} code signals, interview scores</small></div><em>\u2192</em><div>Evidence<small>each scenario, each answer</small></div></div></div></${Section}>
  <${Section} q="Where does each number come from?"><div class="facts"><div><b><${Src} k="m" /></b>Counted by the platform: activities, time, commits, AI suggestions kept.</div><div><b><${Src} k="j" /></b>Rated by AI against a fixed rubric for each module.</div><div><b><${Src} k="w" /></b>Sentences written from stored numbers. They add no new scores.</div></div></${Section}>
  <${Section} q="What does each term mean?"><div class="block" style="padding:4px 24px">${Object.entries(TERMS).map(([k, t]) => html`<div style="display:grid;grid-template-columns:200px minmax(0,1fr);gap:16px;padding:16px 0;border-bottom:1px solid var(--line)" id=${'t-' + k}><div><b>${t[0]}</b><div style="margin-top:6px"><${Src} k=${t[1]} /></div></div><div class="s"><p>${t[2]}</p><p class="muted" style="margin-top:4px"><b style="color:var(--ink);font-weight:600">How:</b> ${t[3]}</p><p class="muted" style="margin-top:4px"><b style="color:var(--ink);font-weight:600">Not:</b> ${t[4]}</p></div></div>`)}</div></${Section}>
  <${Section} q="What rules do the screens follow?"><div class="block"><ol class="acts-list"><li>People are ranked only within one cohort and program.</li><li>Everyone enrolled is listed; anyone without a finished module shows as not ranked yet.</li><li>Cards show whole numbers, tables one decimal. A number never shows two values.</li><li>Every AI-judged score carries its source; test scenarios are judged, not run.</li></ol></div></${Section}><${Sample} /></div>`;

const Reports = () => {
  const [prev, setPrev] = useState(null);
  const row = (name, desc, when, state, action, onClick) => html`<div class="rep"><div><b>${name}</b><div class="xs muted">${desc}</div></div><span class="xs muted when">${when}</span><span><span class="tag plain">${state}</span></span>${onClick ? html`<button type="button" class="btn line" onClick=${onClick}>${action}</button>` : html`<button type="button" class="btn line" disabled>${action}</button>`}</div>`;
  return html`<div class="page"><${Head} eyebrow="Reference" title="Reports" sub="Every report uses the same numbers as these screens." />
    ${COHORTS.map(c => { const live = c.status === 'active'; return html`<${Section} q=${c.cohort} a=${`${c.program} · ${live ? `in progress, week ${c.week} of ${c.weeks}` : `completed ${c.end}`}`}><div class="block" style="padding:4px 24px">
      ${row('Gap analysis', 'Where each person started, skill by skill.', 'At program start', 'Ready', 'Preview', () => setPrev({ c, kind: 'gap' }))}
      ${live ? row('Progress report', 'The cohort and each person, as on these screens.', 'Every Monday, 9:00', 'New', 'Preview', () => setPrev({ c, kind: 'progress' })) : row('Exit report', 'Final outcome per person, with evidence.', 'After the exit interview', 'Ready', 'Preview', () => setPrev({ c, kind: 'exit' }))}
      ${row('Program one-pager', 'The cohort story on one page, for leadership.', live ? 'At program end' : `Completed ${c.end}`, live ? `After ${c.end}` : 'Ready', live ? 'Locked' : 'Preview', live ? null : () => setPrev({ c, kind: 'exit' }))}
      ${row('Learner table', 'Every column on the learners page, as CSV.', 'Any time', 'Ready', 'Copy as CSV', () => copyCsv(c))}</div></${Section}>`; })}
    ${prev && html`<${Preview} p=${prev} close=${() => setPrev(null)} />`}<${Sample} /></div>`;
};
const Preview = ({ p, close }) => {
  const { c, kind } = p, ref = useRef(), title = { gap: 'Gap analysis', progress: 'Progress report', exit: 'Exit report' }[kind];
  useEffect(() => { const k = e => e.key === 'Escape' && close(); document.addEventListener('keydown', k); ref.current && ref.current.focus(); return () => document.removeEventListener('keydown', k); }, []);
  const list = kind === 'gap' ? c.people : [...c.ranked, ...c.people.filter(x => x.learn == null)];
  return html`<div class="modal-bg" onClick=${e => e.target === e.currentTarget && close()}><div class="modal" role="dialog" aria-modal="true" aria-label=${title} tabindex="-1" ref=${ref}>
    <div style="display:flex;justify-content:space-between;align-items:center"><img src="media/logo.png" alt="Trumio" height="26" /><button type="button" class="btn line" onClick=${close}>Close</button></div>
    <div><span class="eyebrow">${title} · ${CLIENT.name}</span><h2 style="font-size:22px;margin-top:6px">${c.cohort}: ${c.program}</h2></div>
    ${kind !== 'gap' && html`<p class="s" style="background:var(--soft);border-radius:10px;padding:12px 14px">${kind === 'progress' ? pulseAnswer(c) : (() => { const b = bands(c); return `${b.T + b.P} of ${c.people.length} Progressed or better: ${b.T} Transformed, ${b.P} Progressed, ${b.I} Incomplete.`; })()}</p>`}
    <div class="scroll"><table><thead><tr><th>Learner</th>${kind === 'gap' ? html`<th>Starting level</th><th>Biggest gap</th>` : html`<th>${kind === 'exit' ? 'Outcome' : 'Status'}</th><th>Progress</th><th>Learnability</th>`}</tr></thead><tbody>
      ${list.map((x, j) => html`<tr><td>${x.name}</td>${kind === 'gap' ? html`<td>${x.a >= 0.72 ? 'L2 on most skills' : 'L1 to L2'}</td><td>${c.skills[(j * 3 + 4) % c.skills.length]}</td>` : html`<td><${Tag} x=${x} /></td><td class="num">${x.progress}%</td><td class="num">${f1(x.learn)}</td>`}</tr>`)}</tbody></table></div>
    <p class="note">Preview built from the same sample data as the screens.</p></div></div>`;
};

// ---------- start page ----------
const Start = ({ setRole }) => html`<main class="start"><img class="logo" src="media/logo.png" alt="Trumio" />
  <div style="display:flex;flex-direction:column;gap:12px"><span class="eyebrow">Analytics · internal demo</span><h1>See what your people learned, one question at a time</h1><p class="lead">Thirteen short chapters take a client from one portfolio answer down to a single line of code and a single interview answer, and back up to what to do this week. Every number is worked out from one sample dataset, so every screen agrees.</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px"><a class="btn" href=${H(R.story(1))} onClick=${() => setRole('admin')}>Start the story</a><a class="btn line" href=${H(R.overview)}>Explore freely</a></div></div>
  <section><h2 style="margin-bottom:8px">The chapters</h2><div class="chapters">${CH.map((c, j) => html`<a href=${H(R.story(j + 1))}><span>${j + 1}</span>${c.q}</a>`)}</div></section>
  <section class="roles"><div><h3>View as the L&D head</h3><p class="s muted">${CLIENT.people.admin.name}, ${CLIENT.people.admin.role}. Every cohort, every learner, every piece of evidence.</p><button type="button" class="btn line" onClick=${() => { setRole('admin'); go(R.overview); }}>Open as L&D head</button></div>
    <div><h3>View as the exec</h3><p class="s muted">${CLIENT.people.exec.name}, ${CLIENT.people.exec.role}. Same numbers, fewer menus.</p><button type="button" class="btn line" onClick=${() => { setRole('exec'); go(R.overview); }}>Open as exec</button></div></section>
  <${Sample} /></main>`;

// ---------- frame ----------
const Side = ({ route, role, setRole, open }) => {
  const who = CLIENT.people[role], need = counts(c0).behind.length + counts(c0).watch.length;
  const on = t => (t ? 'it on' : 'it');
  return html`<nav class=${'side' + (open ? ' open' : '')} aria-label="Analytics">
    <a class="logo" href="#" aria-label="Demo start"><img src="media/logo.png" alt="Trumio" /></a>
    <div class="ws"><i>N</i><span><b>${CLIENT.name}</b><small>Workplace</small></span></div>
    <span class="grp">Overview</span>
    <a class=${on(route.startsWith('story-'))} href=${H(R.story(1))}>Guided story</a>
    <a class=${on(route === 'overview')} href=${H(R.overview)}>Analytics</a>
    <span class="grp">Cohorts</span>
    ${COHORTS.map(c => html`<a class=${on(route === R.cohort(c.id))} href=${H(R.cohort(c.id))}>${c.cohort}${c.status === 'active' && need > 0 && html`<span class="n">${need}</span>`}</a>`)}
    ${role === 'admin' && html`<span class="grp">People</span><a class=${on(route.startsWith('learners-') || /^(learner|module|code|interview|next)-/.test(route))} href=${H(R.learners(c0.id))}>Learners</a>`}
    <span class="grp">Reference</span>
    <a class=${on(route === 'reports')} href=${H(R.reports)}>Reports</a>
    <a class=${on(route === 'scores')} href=${H(R.scores)}>How scores work</a>
    <div class="me"><i>${initials(who.name)}</i><span style="flex:1"><b>${who.name}</b><small>${who.role}</small></span></div>
    <div class="seg" style="margin:8px 4px 0" role="group" aria-label="View as"><button type="button" class=${role === 'admin' ? 'on' : ''} onClick=${() => setRole('admin')}>L&D head</button><button type="button" class=${role === 'exec' ? 'on' : ''} onClick=${() => setRole('exec')}>Exec</button></div>
  </nav>`;
};

const NotFound = () => html`<div class="page"><${Head} eyebrow="Not found" title="That page isn't here" /><a class="btn" style="align-self:flex-start" href=${H(R.overview)}>Go to the overview</a></div>`;

const App = () => {
  const read = () => location.hash.replace(/^#\/?/, '');
  const [route, setRoute] = useState(read());
  const [role, setRoleS] = useState(store.get('role', 'admin') === 'exec' ? 'exec' : 'admin');
  const [open, setOpen] = useState(false), [msg, setMsg] = useState('');
  toastSet = t => { setMsg(t); clearTimeout(toastSet.t); toastSet.t = setTimeout(() => setMsg(''), 2800); };
  const setRole = r => { store.set('role', r); setRoleS(r); };
  useEffect(() => { const f = () => { setRoute(read()); setOpen(false); window.scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const s = route.split('-');
  let page = null, title = 'Analytics';
  if (!route) return html`<${Start} setRole=${setRole} />`;
  if (s[0] === 'story' && CH[+s[1] - 1]) { page = html`<${Story} n=${+s[1]} role=${role} />`; title = `Chapter ${s[1]}: ${CH[+s[1] - 1].q}`; }
  else if (route === 'overview') page = html`<${Overview} role=${role} />`;
  else if (s[0] === 'cohort' && cohort(s[1])) { page = html`<${CohortPage} c=${cohort(s[1])} role=${role} />`; title = cohort(s[1]).cohort; }
  else if (s[0] === 'learners' && cohort(s[1])) { page = html`<${LearnersPage} c=${cohort(s[1])} />`; title = 'Learners'; }
  else if (['learner', 'module', 'code', 'interview', 'next'].includes(s[0]) && person(s[1], s[2])) {
    const c = cohort(s[1]), x = person(s[1], s[2]), m = s[3] ? x.mods[+s[3] - 1] : null; title = x.name;
    if (s[0] === 'learner') page = html`<${LearnerPage} c=${c} x=${x} />`;
    else if (s[0] === 'next' && x.fin.length) page = html`<${NextPage} c=${c} x=${x} />`;
    else if (m && s[0] === 'module') page = html`<${ModulePage} c=${c} x=${x} m=${m} />`;
    else if (m && m.done && s[0] === 'code') page = html`<${CodePage} c=${c} x=${x} m=${m} />`;
    else if (m && m.done && s[0] === 'interview') page = html`<${InterviewPage} c=${c} x=${x} m=${m} />`;
  } else if (route === 'scores') { page = html`<${Scores} />`; title = 'How scores work'; }
  else if (route === 'reports') { page = html`<${Reports} />`; title = 'Reports'; }
  document.title = `${title} · Trumio Analytics demo`;
  return html`<div class="topbar"><button type="button" class="btn line" aria-expanded=${open} onClick=${() => setOpen(!open)}>Menu</button><img src="media/logo.png" alt="Trumio" /></div>
    <div class="frame"><${Side} route=${route} role=${role} setRole=${setRole} open=${open} /><main class="main" id="main">${page || html`<${NotFound} />`}</main></div>${msg && html`<div class="toast" role="status">${msg}</div>`}`;
};

const root = document.getElementById('app');
root.textContent = '';
render(html`<${App} />`, root);
