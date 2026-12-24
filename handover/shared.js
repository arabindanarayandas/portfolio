/* Shared by the app and by every page it publishes. No dependencies. */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const count = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');

/* ---------- Project facts ---------- */
const optOf = (p, q) => q.options.find(o => o.id === p.ans?.[q.id]) || q.options[0];
const isDecided = (p, q) => { const a = p.ans?.[q.id]; return a === 'own' ? !!p.own?.[q.id] : !!a && a !== 'open'; };
const answerText = (p, q) => p.ans?.[q.id] === 'own' && p.own?.[q.id] ? p.own[q.id] : optOf(p, q).label;
const openQuestions = p => p.plan.questions.filter(q => !isDecided(p, q));
const rulesOf = p => Object.fromEntries(p.plan.questions.map(q => [q.id, optOf(p, q).id]));
const htmlOf = p => p.versions[p.cur].html;
const fakeNumbers = p => Object.fromEntries(p.plan.fakes.map((f, i) => [f.id, i + 1]));
function tasksOf(p) {
  const t = p.plan.tasks.map(x => ({ id: x.id, title: x.title, detail: x.detail || '' }));
  for (const q of p.plan.questions) {
    if (p.ans?.[q.id] === 'own' && p.own?.[q.id]) t.push({ id: 'rule-' + q.id, title: 'Build this rule: ' + p.own[q.id], detail: 'Answers: ' + q.q });
    else { const o = optOf(p, q); if (o.task) t.push({ id: 'rule-' + q.id, title: o.task, detail: isDecided(p, q) ? 'Decided: ' + o.label : 'Not decided yet. The demo assumes: ' + o.label }); }
  }
  p.plan.checks.forEach((c, i) => t.push({ id: 'check-' + i, title: c, detail: 'Check before release' }));
  return t;
}
function briefOf(p) {
  const P = p.plan, L = [`# ${P.title}`, '', P.goal, '', p.pub?.url ? `Working demo: ${p.pub.url}\n` : ''];
  L.push('## Rules decided');
  P.questions.filter(q => isDecided(p, q)).forEach(q => L.push(`- **${q.q}** ${answerText(p, q)}`));
  const o = openQuestions(p);
  if (o.length) { L.push('', '## Still open', 'Ask before building these.'); o.forEach(q => L.push(`- **${q.q}** The demo assumes: ${optOf(p, q).label}`)); }
  L.push('', '## Fake in the demo', 'The screens, words and rules are what to build. These parts only look real.');
  P.fakes.forEach((f, i) => L.push(`${i + 1}. **${f.what}.** ${f.really}`));
  L.push('', '## Tasks'); tasksOf(p).forEach(t => L.push(`- [ ] ${t.title}${t.detail ? ` (${t.detail})` : ''}`));
  return L.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
}
/* What leaves the browser when a project is shared: no history, no keys. */
const shareable = p => ({ v: 1, title: p.plan.title, product: p.product, device: p.device, plan: p.plan, ans: p.ans || {}, own: p.own || {}, versions: [{ html: htmlOf(p), note: 'Shared version' }], cur: 0, pub: p.pub ? { url: p.pub.url, repo: p.pub.repo, taskRepo: p.pub.taskRepo, issues: p.pub.issues, slug: p.pub.slug } : null, at: Date.now() });

/* ---------- Running a demo ----------
   The demo is code written by AI, so it runs in a sealed frame: no network, no storage,
   and no way to reach the page around it. It talks to us only by messages. */
function handoverRuntime(init) {
  const cb = [], sc = [], errs = [];
  const H = window.handover = {
    rules: init.rules || {}, offline: !!init.offline,
    rule: id => H.rules[id],
    onChange(f) { cb.push(f); run([f]); },
    onScreen(f) { sc.push(f); if (init.screen) run([f], init.screen); }
  };
  const send = (type, x) => parent.postMessage({ ho: 1, key: init.key, type, ...x }, '*');
  const bad = m => { m = String(m).slice(0, 400); if (errs.length < 8 && !errs.includes(m)) { errs.push(m); send('error', { msg: m }); } };
  const run = (l, a) => l.forEach(f => { try { f(a); } catch (e) { bad(e && e.message || e); } });
  addEventListener('error', e => bad(e.message));
  addEventListener('unhandledrejection', e => bad(e.reason && e.reason.message || e.reason));
  for (const k of ['localStorage', 'sessionStorage']) { const m = {}; try { Object.defineProperty(window, k, { value: { getItem: i => i in m ? m[i] : null, setItem: (i, v) => { m[i] = String(v); }, removeItem: i => { delete m[i]; }, clear() { for (const i in m) delete m[i]; } } }); } catch (e) {} }
  addEventListener('submit', e => e.preventDefault());
  addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href]'); if (a) e.preventDefault(); });
  /* Pink marks on the parts that are not real */
  let layer, on = !!init.marks;
  const paint = () => {
    if (!document.body) return;
    if (!layer) { layer = document.createElement('div'); layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647;overflow:hidden'; document.documentElement.appendChild(layer); }
    if (!on) { if (layer.firstChild) layer.textContent = ''; return; }
    const h = []; document.querySelectorAll('[data-fake]').forEach(e => {
      const r = e.getBoundingClientRect(), n = (init.nums || {})[e.dataset.fake]; if (!n || r.width < 4 || r.height < 4 || getComputedStyle(e).visibility === 'hidden') return;
      h.push(`<i style="position:absolute;left:${r.left - 3}px;top:${r.top - 3}px;width:${r.width + 6}px;height:${r.height + 6}px;border:2px dashed #ff2e7e;border-radius:8px"></i><i style="position:absolute;left:${Math.min(r.right - 12, innerWidth - 25)}px;top:${Math.max(r.top - 12, 2)}px;width:23px;height:23px;border-radius:50%;background:#ff2e7e;color:#06222e;font:700 13px/23px system-ui,sans-serif;text-align:center">${n}</i>`);
    });
    const s = h.join(''); if (layer._s !== s) { layer._s = s; layer.innerHTML = s; }
  };
  setInterval(paint, 200);
  addEventListener('message', e => {
    const d = e.data; if (e.source !== parent || !d || d.ho !== 1) return;
    if (d.rules) H.rules = d.rules; if ('offline' in d) H.offline = !!d.offline;
    if ('marks' in d) { on = d.marks; paint(); }
    if (d.rules || 'offline' in d) run(cb);
    if (d.screen) run(sc, d.screen);
    if (d.probe) setTimeout(() => send('probe', { id: d.probe, chars: document.body.innerText.trim().length, wide: document.documentElement.scrollWidth - innerWidth, fakes: [...new Set([...document.querySelectorAll('[data-fake]')].map(x => x.dataset.fake))] }), 60);
  });
  addEventListener('load', () => setTimeout(() => send('ready', { errs }), 50));
}
function wrapDemo(html, init) {
  const head = `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline' https://fonts.googleapis.com;font-src https://fonts.gstatic.com data:;img-src data: blob:;media-src data: blob:"><script>(${handoverRuntime})(${JSON.stringify(init).replace(/</g, '\\u003c')})<\/script>`;
  const m = /<head[^>]*>/i.exec(html); if (m) return html.slice(0, m.index + m[0].length) + head + html.slice(m.index + m[0].length);
  const d = /<html[^>]*>/i.exec(html), at = d ? d.index + d[0].length : (/<!doctype[^>]*>/i.exec(html)?.[0].length || 0);
  return html.slice(0, at) + '<head>' + head + '</head>' + html.slice(at);
}
class Demo {
  constructor(box, on = {}) {
    this.box = box; this.on = on; this.state = { rules: {}, offline: false, marks: false };
    addEventListener('message', e => {
      const d = e.data; if (!this.f || e.source !== this.f.contentWindow || !d || d.ho !== 1 || d.key !== this.key) return;
      if (d.type === 'ready') this.ready?.(d.errs); this.on[d.type]?.(d);
    });
    this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(box);
  }
  load(html, device, st = {}) {
    Object.assign(this.state, st); this.device = device; this.key = Math.random().toString(36).slice(2);
    this.box.className = 'dev ' + (device === 'web' ? 'web' : 'phone');
    this.f = document.createElement('iframe'); this.f.title = 'Working demo'; this.f.setAttribute('sandbox', 'allow-scripts allow-forms');
    this.f.srcdoc = wrapDemo(html, { ...this.state, key: this.key });
    this.box.replaceChildren(this.f); this.fit();
    return new Promise(r => { const t = setTimeout(() => r(['The demo did not start']), 9000); this.ready = e => { clearTimeout(t); r(e); }; });
  }
  fit() { if (!this.f) return; if (this.device !== 'web') { this.f.style.cssText = ''; return; } const w = Math.max(1100, this.box.clientWidth), k = this.box.clientWidth / w; this.f.style.cssText = `width:${w}px;height:${this.box.clientHeight / k}px;transform:scale(${k});transform-origin:0 0`; }
  set(x) { Object.assign(this.state, x); this.f?.contentWindow?.postMessage({ ho: 1, ...x }, '*'); }
}

/* ---------- Links that carry the whole project ---------- */
const pipe = async (bytes, S) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(S)).arrayBuffer());
async function pack(o) { const z = await pipe(new TextEncoder().encode(JSON.stringify(o)), new CompressionStream('deflate-raw')); let s = ''; for (let i = 0; i < z.length; i += 8192) s += String.fromCharCode(...z.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
async function unpack(t) { const b = atob(t.replace(/-/g, '+').replace(/_/g, '/')); return JSON.parse(new TextDecoder().decode(await pipe(Uint8Array.from(b, c => c.charCodeAt()), new DecompressionStream('deflate-raw')))); }
