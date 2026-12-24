{
const $ = i => document.getElementById(i), SITE = 'https://auronara.com/handover/';
const steps = [['demo', 'Demo'], ['questions', 'Questions'], ['share', 'Share'], ['engineer', 'Engineer view']];
let P = null, tab = 'home', all = [], draft = store.get('draft') || { text: '', product: '', device: 'phone', images: [] }, job = null, err = '', note = '', later = null, dom = null, inbox = null, claudeApp = !!window.claude?.use, saver = null, sampleHtml = '';

/* ---------- Saved projects ---------- */
const mem = new Map(), db = new Promise(r => { try { const q = indexedDB.open('handover', 1); q.onupgradeneeded = () => q.result.createObjectStore('projects', { keyPath: 'id' }); q.onsuccess = () => r(q.result); q.onerror = () => r(null); } catch { r(null); } });
const tx = async (mode, f) => { const d = await db; if (!d) return null; return new Promise((r, j) => { const t = d.transaction('projects', mode), q = f(t.objectStore('projects')); t.oncomplete = () => r(q.result); t.onerror = () => j(t.error); }); };
const loadAll = async () => { all = ((await tx('readonly', s => s.getAll())) || [...mem.values()]).sort((a, b) => b.at - a.at); };
const save = async () => { if (!P) return; if (P.sample) P = { ...P, sample: false, id: crypto.randomUUID() }; P.at = Date.now(); mem.set(P.id, P); const i = all.findIndex(x => x.id === P.id); if (i >= 0) all.splice(i, 1); all.unshift(P); try { await tx('readwrite', s => s.put(P)); } catch { err = 'This browser couldn’t save the project. Download the file from Share to keep it.'; } };
const saveDraft = () => store.set('draft', { ...draft, images: draft.images.join('').length < 3e6 ? draft.images : [] });

/* ---------- The demo on the right ---------- */
const demo = new Demo($('dev'), { error: () => {} });
const ui = { off: false, marks: false };
const mount = screen => { ui.off = false; return demo.load(htmlOf(P), P.device, { rules: rulesOf(P), nums: fakeNumbers(P), marks: ui.marks, offline: false, screen: screen || P.plan.screens[0].id }).then(() => { demo.state.screen = null; }); };
function see(q) { const o = optOf(P, q); ui.off = !!q.offline; demo.set({ rules: rulesOf(P), offline: ui.off }); demo.set({ screen: o.screen || q.screen || P.plan.screens[0].id }); tools(); }
const tools = () => { $('tools').innerHTML = `${P.plan.questions.some(q => q.offline) ? `<label class="sw"><input type="checkbox" id="off"${ui.off ? ' checked' : ''}>Turn off the internet</label>` : ''}<label class="sw p"><input type="checkbox" id="mk"${ui.marks ? ' checked' : ''}>Mark what’s fake</label>`; };

/* Runs the new demo out of sight and tries every screen and every answer, so broken ones never reach the person. */
async function test(html, plan) {
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:-9999px;top:0;width:1100px;height:680px'; document.body.append(box);
  const bad = new Set(), seen = new Set(), wait1 = new Map(); let blank = 0;
  const d = new Demo(box, { error: e => bad.add('Error: ' + e.msg), probe: e => { wait1.get(e.id)?.(e); } }), base = Object.fromEntries(plan.questions.map(q => [q.id, q.options[0].id]));
  const look = async name => { const id = Math.random(), r = await new Promise(r => { wait1.set(id, r); d.set({ probe: id }); setTimeout(() => r(null), 2500); }); if (!r) return bad.add(`The demo froze on: ${name}`); r.fakes.forEach(f => seen.add(f)); if (r.chars < 8) bad.add(`Nothing shows on: ${name}`); if (r.wide > 4 && plan.device !== 'web') bad.add(`Too wide for a phone, scrolls sideways on: ${name}`); };
  if (plan.device !== 'web') box.style.width = '300px';
  (await d.load(html, plan.device, { rules: base, screen: null })).forEach(e => bad.add('Error: ' + e));
  await look('the first screen');
  for (const s of plan.screens) { d.set({ screen: s.id }); await look(`screen "${s.id}"`); }
  for (const q of plan.questions) for (const o of q.options) { d.set({ rules: { ...base, [q.id]: o.id }, offline: q.offline }); d.set({ screen: o.screen || q.screen || plan.screens[0].id }); await look(`question "${q.id}" answered "${o.id}"`); }
  plan.fakes.forEach(f => { if (!seen.has(f.id)) bad.add(`data-fake="${f.id}" never appears`); });
  d.ro.disconnect(); d.f = null; box.remove(); return [...bad].slice(0, 12);
}

/* ---------- Building ---------- */
const S = ['Finding the questions your engineer will ask', 'Designing and building the demo', 'Trying every screen and every answer'];
async function build() {
  if (!draft.text.trim()) { err = 'Describe the feature first. One or two sentences is enough.'; return draw(); }
  if (!AI.ready()) { later = build; return dialog('ai'); }
  err = ''; const b = { ...draft, images: [...draft.images] }; job = { at: 0, kind: 'build', ctl: new AbortController() }; draw(1);
  const signal = job.ctl.signal, sys = PLAN_SYS, user = planFor(b);
  try {
    await AI.refresh(); let plan; const eyes = AI.models.find(m => m.id === AI.conn?.model)?.eyes !== false, images = eyes ? b.images : [];
    for (let i = 0; !plan; i++) { const t = await AI.ask({ system: sys, user, images, signal }); try { plan = cleanPlan(t); } catch { if (i) throw new Friendly('The AI’s plan came back incomplete. Try again, or pick another model.'); } }
    plan.device = b.device; job.at = 1; job.plan = plan; draw();
    const spec = `${user}\n\nThe plan:\n${JSON.stringify(plan, null, 1)}`;
    let html = cleanHtml(await AI.ask({ system: BUILD_SYS, user: spec, images, signal, onText: t => { job.lines = t.split('\n').length; progress(); } }));
    job.at = 2; draw(); html = await mend(html, plan, signal);
    P = { id: crypto.randomUUID(), at: Date.now(), product: b.product, device: b.device, brief: { ...b, images: [] }, plan, ans: {}, own: {}, versions: [{ html: html.html, note: 'First version', at: Date.now(), left: html.left }], cur: 0 };
    draft = { text: '', product: b.product, device: b.device, images: [] }; saveDraft(); job = null; ui.marks = false; await save(); go('demo');
  } catch (e) { fail(e); }
}
async function mend(html, plan, signal) {
  let left = await test(html, plan); if (!left.length) return { html, left: 0 };
  if (job) { job.fix = left.length; draw(); }
  try { const c = readChange(await AI.ask({ system: CHANGE_SYS, signal, user: `The plan:\n${JSON.stringify(plan)}\n\nThe current file:\n${html}\n\nThe request: this demo has problems. Fix all of them without changing how it looks.\n- ${left.join('\n- ')}` }), html), l2 = await test(c.html, plan); if (l2.length < left.length) { html = c.html; left = l2; } } catch (e) { if (e.name === 'AbortError') throw e; }
  return { html, left: left.length };
}
async function change(text) {
  text = text.trim(); if (!text) return; if (!AI.ready()) { later = () => change(text); return dialog('ai'); }
  err = ''; note = ''; job = { kind: 'change', text, ctl: new AbortController() }; draw(); const signal = job.ctl.signal, id = P.id, html = htmlOf(P);
  try {
    await AI.refresh(); const user = `The plan:\n${JSON.stringify(P.plan)}\n\nThe current file:\n${html}\n\nThe request, in their own words:\n"""\n${text}\n"""`, on = t => { if (job) { job.lines = t.split('\n').length; progress(); } };
    let c = readChange(await AI.ask({ system: CHANGE_SYS, user, signal, onText: on }), html);
    if (c.missed) c = readChange(await AI.ask({ system: CHANGE_SYS, user: user + '\n\nSend the whole new file in <html> tags this time, not edits.', signal, onText: on }), html);
    if (c.missed || c.html === html) throw new Friendly('The AI couldn’t make that change. Say it another way, with the screen it’s on.');
    const plan = structuredClone(P.plan), nid = (s, l) => { let i = GH.slug(String(s || 'new')).slice(0, 30), k = i, n = 2; while (l.some(x => x.id === k)) k = i + '-' + n++; return k; };
    c.tasks.filter(t => t?.title).slice(0, 5).forEach(t => plan.tasks.push({ id: nid(t.id, plan.tasks), title: String(t.title), detail: String(t.detail || '') }));
    c.fakes.filter(f => f?.id && f.what).slice(0, 5).forEach(f => { if (!plan.fakes.some(x => x.id === f.id)) plan.fakes.push({ id: String(f.id), what: String(f.what).replace(/\.$/, ''), really: String(f.really || ''), screen: String(f.screen || '') }); });
    job.kind = 'check'; draw(); const m = await mend(c.html, { ...plan, device: P.device }, signal); if (P?.id !== id) return;
    P.versions = P.versions.slice(0, P.cur + 1); P.versions[P.cur].plan = P.plan; P.versions.push({ html: m.html, plan, note: c.note, at: Date.now(), left: m.left }); if (P.versions.length > 30) P.versions.shift(); P.cur = P.versions.length - 1; P.plan = plan;
    job = null; note = c.note; await save(); mount(); draw();
  } catch (e) { fail(e, text); }
}
function fail(e, keep) { const stop = e.name === 'AbortError'; job = null; err = stop ? '' : e instanceof Friendly ? e.message : 'Something went wrong: ' + e.message; if (!(e instanceof Friendly) && !stop) console.error(e); draw(); if (keep && $('ask')) $('ask').value = keep; }
const progress = () => { const e = $('lines'); if (e && job?.lines) e.textContent = `${job.lines} lines written`; };

/* ---------- Screens ---------- */
const errBox = () => err ? `<div class="err" role="alert"><span>${esc(err)}</span><button class="txt" id="noerr">Close</button></div>` : '';
const V = {
home: () => `<div class="hero"><div style="display:grid;gap:20px"><h1>What should people be able to do?</h1>
  <p class="say">Describe a feature in plain words. You get a working demo, the questions your engineer would ask, and one link with everything they need to build it.</p>${errBox()}
  ${job ? working() : `<div class="box"><label for="brief" hidden>Describe the feature</label><textarea id="brief" placeholder="People keep forgetting their appointments. I want them to get a reminder the day before and move the appointment themselves without calling us.">${esc(draft.text)}</textarea>
  <div class="row"><input type="text" id="product" style="width:min(260px,100%)" placeholder="Product or company name" aria-label="Product or company name" value="${esc(draft.product)}"><span class="seg" role="radiogroup" aria-label="Type of product"><label><input type="radio" name="device" id="d-phone" value="phone"${draft.device !== 'web' ? ' checked' : ''}>Phone app</label><label><input type="radio" name="device" id="d-web" value="web"${draft.device === 'web' ? ' checked' : ''}>Website</label></span></div>
  <div class="row"><label class="alt" style="cursor:pointer" for="shots">Add screenshots of your product</label><input type="file" id="shots" accept="image/*" multiple style="position:absolute;opacity:0;width:1px;height:1px">${!claudeApp && (window.SpeechRecognition || window.webkitSpeechRecognition) ? `<button class="alt" id="talk">${rec ? 'Stop listening' : 'Speak instead'}</button>` : ''}</div>
  ${draft.images.length ? `<div class="pics">${draft.images.map((u, i) => `<button data-rm="${i}" aria-label="Remove screenshot ${i + 1}"><img src="${u}" alt=""><span>Remove</span></button>`).join('')}</div>` : '<p class="small soft">With screenshots, the demo looks like your product. Up to four.</p>'}
  <div class="row"><button class="go" id="make">Make the demo</button><span class="small soft">Takes a few minutes</span></div></div>`}</div>
  <aside><div class="phone" id="peek"></div></aside></div>
  <div class="list"><h2>${all.length ? 'Your projects' : 'See a finished one first'}</h2>${all.map(p => `<div class="item"><button data-open="${esc(p.id)}"><b>${esc(p.plan.title)}</b><span class="small soft">${esc(p.product || 'No product name')}, ${p.pub?.live ? 'live' : 'not shared yet'}, ${openQuestions(p).length ? count(openQuestions(p).length, 'question') + ' open' : 'all questions answered'}</span></button><button class="txt small" data-del="${esc(p.id)}">${del === p.id ? 'Really delete?' : 'Delete'}</button></div>`).join('')}
  <div class="item"><button data-open="sample"><b>Pause deliveries</b><span class="small soft">Sample project for Marigold, a made-up vegetable box company. Nothing to connect.</span></button></div>
  <div><label class="txt" for="bring" style="cursor:pointer;display:inline-flex;align-items:center">Open a Handover file</label><input type="file" id="bring" accept=".html,.json" style="position:absolute;opacity:0;width:1px;height:1px"></div></div>`,
demo: () => `<div style="display:grid;gap:8px"><h1>${esc(P.plan.title)}</h1><p>${esc(P.plan.goal)}</p></div>${errBox()}
  ${job ? working() : `<div class="box"><label for="ask"><h2>Ask for a change</h2></label><textarea id="ask" placeholder="Make the main button easier to find, and ask people why they’re doing this."></textarea><div class="row"><button class="go" id="send">Make the change</button>${P.cur ? '<button class="alt" id="undo">Undo last change</button>' : ''}</div>${note ? `<p role="status"><b>Done.</b> ${esc(note)}</p>` : ''}${P.versions[P.cur].left ? `<p class="soft">${count(P.versions[P.cur].left, 'small problem')} may still be there. <button class="txt" id="fix">Try to fix</button></p>` : ''}</div>`}
  <div class="box"><h2>Screens</h2><div class="row">${P.plan.screens.map(s => `<button class="alt" data-scr="${esc(s.id)}">${esc(s.name)}</button>`).join('')}</div></div>
  <div class="row"><button class="go" data-tab="questions">Answer the questions</button><span class="soft">${left()}</span></div>
  <details><summary>What you asked for${P.versions.length > 1 ? ', and every version' : ''}</summary><div class="box"><p style="white-space:pre-line">${esc(P.brief.text)}</p>${P.versions.length > 1 ? P.versions.map((v, i) => `<div class="ver"><span>${esc(v.note)}</span>${i === P.cur ? '<span class="soft small">Showing</span>' : `<button class="txt small" data-ver="${i}">Go back to this</button>`}</div>`).join('') : ''}</div></details>`,
questions: () => `<h1>What your engineer would ask</h1><p>Pick an answer and the demo shows it. If it isn’t your call, leave it for the engineer.</p>${errBox()}
  ${P.plan.questions.map(q => { const a = P.ans[q.id], r = (v, t, c = '') => `<label class="opt ${c}"><input type="radio" id="${esc(q.id)}-${esc(v)}" name="${esc(q.id)}" value="${esc(v)}"${a === v ? ' checked' : ''}>${t}</label>`; return `<fieldset><legend>${esc(q.q)}</legend><p class="why">${esc(q.why)}</p>${q.options.map(o => r(o.id, esc(o.label))).join('')}${r('own', 'Something else')}${a === 'own' ? `<div style="display:grid;gap:8px;padding:0 12px 10px 44px"><textarea id="own-${esc(q.id)}" data-own="${esc(q.id)}" aria-label="Your own answer" placeholder="Write the rule in your own words">${esc(P.own[q.id] || '')}</textarea><div class="row"><button class="alt" data-apply="${esc(q.id)}">Show it in the demo</button><span class="small soft">Uses AI</span></div></div>` : ''}${r('open', 'Not sure. Leave it for the engineer.', 'soft')}${a ? `<button class="alt jump" style="justify-self:start" data-see="${esc(q.id)}">See it in the demo</button>` : ''}</fieldset>`; }).join('')}
  <div class="row"><button class="go" data-tab="share">Share it</button><span class="soft">${left()}</span></div>`,
share: () => { const t = tasksOf(P), o = openQuestions(P).length, pub = P.pub, stale = pub?.at && pub.stamp !== stampOf(P), mine = GH.c && pub?.repo === GH.c.repo; return `<h1>One link for your engineer</h1>${errBox()}
  <div class="box"><h2>What’s in it</h2><dl><div><dt>Demo</dt><dd>Works in their browser, nothing to install</dd></div><div><dt>Rules</dt><dd>${P.plan.questions.length - o} decided${o ? `, ${o} open` : ''}</dd></div><div><dt>Fake parts</dt><dd>${P.plan.fakes.length}, each marked in pink</dd></div><div><dt>Tasks</dt><dd>${t.length} to plan from</dd></div></dl></div>
  ${claudeApp ? `<div class="box"><h2>Send it as a file</h2><p>One file with everything in it. Your engineer opens it in any browser.</p><div class="row"><button class="go" id="file">Download the file</button></div><p class="soft">To get a live link, GitHub tasks and your own address, open the same file at <a href="${SITE}" target="_blank" rel="noopener">auronara.com/handover</a>.</p></div>`
  : `<div class="box"><h2>${pub?.live ? 'Your live link' : 'Put it online'}</h2>${job?.kind === 'pub' ? `<p role="status">${esc(job.say)}…</p>` : pub?.at && (mine || !GH.c) ? `<p class="url"><a href="${esc(pub.url)}" target="_blank" rel="noopener">${esc(pub.url.replace(/^https?:\/\//, ''))}</a></p>${pub.live ? '' : '<p>GitHub is still putting it online. Try the link in a few minutes.</p>'}${stale ? '<p><b>You’ve changed things since.</b> Publish again to update the link.</p>' : ''}<div class="row"><button class="${stale ? 'go' : 'alt'}" id="pub">${stale ? 'Publish the changes' : 'Publish again'}</button><button class="${stale ? 'alt' : 'go'}" id="cmsg">Copy a message for your engineer</button></div>` : `<p>A short link that stays the same when you update it. It’s free, and it lives in your own GitHub.</p><p class="soft">It’s public: anyone who has the link can open it, and the files can be seen on GitHub. Don’t publish anything secret.</p><div class="row"><button class="go" id="pub">${GH.c ? `Publish to ${esc(GH.c.repo)}` : 'Connect GitHub and publish'}</button></div>`}</div>
  ${pub?.at && mine ? tasksBox(t) + domainBox() + inboxBox() : ''}
  <div class="box"><h2>${pub?.at ? 'Other ways to send it' : 'Or send it without an account'}</h2><p>The file is the most private way. The quick link carries the whole project inside the link itself, so it’s very long and some chat apps cut it.</p><div class="row"><button class="alt" id="file">Download a file</button><button class="alt" id="quick">Copy a quick link</button><button class="alt" id="cbrief">Copy the brief as text</button></div></div>`}`; }
};
let del = '', rec = null;
const left = () => { const n = openQuestions(P).length; return n ? `${count(n, 'question')} still open` : 'All questions answered'; };
const working = () => job.kind === 'build' ? `<div class="box"><div class="prog" role="status">${S.map((t, i) => `<div class="${i < job.at ? 'y' : i === job.at ? 'n' : ''}"><i></i><span>${job.fix && i === 2 ? `Fixing ${count(job.fix, 'problem')} it found` : t}${i === 1 && job.at === 1 ? ' <span class="small soft" id="lines"></span>' : ''}</span></div>`).join('')}</div>${job.plan ? `<div class="msg" style="white-space:normal"><b>${esc(job.plan.title)}</b><br>${job.plan.questions.map(q => esc(q.q)).join('<br>')}</div>` : ''}<p class="small soft">Keep this page open. It can take a few minutes.</p><div><button class="alt" id="stop">Stop</button></div></div>`
  : `<div class="box"><p role="status"><b>${job.kind === 'check' ? 'Trying every screen again' : 'Making the change'}</b> <span class="small soft" id="lines"></span></p><p class="soft">${esc(job.text)}</p><div><button class="alt" id="stop">Stop</button></div></div>`;
const tasksBox = t => { const n = t.filter(x => P.pub.issues?.[x.id]).length; return `<div class="box"><h2>Tasks on GitHub</h2>${job?.kind === 'tasks' ? `<p role="status">${esc(job.say)}…</p>` : n === t.length ? `<p>All ${n} tasks are in <a href="https://github.com/${esc(P.pub.taskRepo)}/issues" target="_blank" rel="noopener">${esc(P.pub.taskRepo)}</a>.</p>` : `<p>Adds ${n ? `the ${t.length - n} new` : `all ${t.length}`} tasks to a repository, each linked to the demo.</p><div class="row"><input type="text" id="trepo" style="width:min(320px,100%)" aria-label="Repository for the tasks" value="${esc(P.pub.taskRepo || GH.c.repo)}"><button class="alt" id="tasks">Add the tasks</button></div>`}</div>`; };
const domainBox = () => { const host = P.pub.url.replace(/^https?:\/\//, '').split('/')[0], own = !/\.github\.io$/.test(host); return `<div class="box"><h2>Your own address</h2>${own && !dom ? `<p>All your projects are at <b>${esc(host)}</b>.</p><div><button class="alt" id="dcheck" data-host="${esc(host)}">Check it</button></div>` : !dom ? `<p>Use an address like <b>auro.saturday.com</b> in place of ${esc(host)}. You set it up once and every project uses it.</p><div class="row"><input type="text" id="dname" style="width:min(320px,100%)" placeholder="yourname.yourcompany.com" aria-label="Your address"><button class="alt" id="dgo">Continue</button></div>` : dom.busy ? `<p role="status">${esc(dom.busy)}…</p>` : `<p class="url">${esc(dom.d.full)}</p>
  ${dom.taken === false ? `<p><b>${esc(dom.d.base)} looks free to buy.</b> Buy it, then come back here. The seller’s page shows the price.</p><div class="row"><a class="alt" target="_blank" rel="noopener" href="https://www.namecheap.com/domains/registration/results/?domain=${esc(dom.d.base)}">Buy at Namecheap</a><a class="alt" target="_blank" rel="noopener" href="https://www.godaddy.com/domainsearch/find?domainToCheck=${esc(dom.d.base)}">Buy at GoDaddy</a></div>` : ''}
  ${dom.taken === null ? `<p class="soft">We couldn’t check whether ${esc(dom.d.base)} is already taken. Check with a domain seller if you don’t own it.</p>` : ''}${dom.live ? '<p><b>It’s working.</b> Publish again so your links use it.</p>' : `<p>${dom.taken === false ? 'Once it’s yours, add' : `Add`} ${dom.rec.length > 1 ? 'these records' : 'this record'} where ${esc(dom.d.base)} is managed. If your company owns it, send this to whoever runs the website.</p><div class="dns"><span>Type</span><span>Name</span><span>Value</span>${dom.rec.map(r => r.map(x => `<b>${esc(x)}</b>`).join('')).join('')}</div>`}
  ${dom.msg ? `<p role="status">${esc(dom.msg)}</p>` : ''}<div class="row">${dom.live ? '' : `<button class="go" id="dset">${dom.set ? 'Check again' : 'I’ve added it'}</button><button class="alt" id="dcopy">Copy the record</button>`}<button class="txt" id="dback">Use a different address</button></div>`}</div>`; };
const inboxBox = () => `<div class="box"><h2>Questions from your engineer</h2>${!inbox ? '<p>When they press “Ask a question” on your page, it arrives here.</p>' : inbox.length ? inbox.map(m => `<div style="display:grid;gap:8px"><b>${esc(m.title)}</b><p class="msg">${esc(m.body || 'No details')}</p><span class="small soft">From ${esc(m.who)}</span><textarea id="r-${m.n}" aria-label="Your reply"></textarea><div class="row"><button class="alt" data-reply="${m.n}">Reply and close</button></div></div>`).join('') : '<p>Nothing waiting.</p>'}<div><button class="alt" id="inbox">Check for questions</button></div></div>`;

function draw(top) {
  const f = document.activeElement?.id, was = {}; document.querySelectorAll('#work textarea,#work input[type=text]').forEach(e => { if (e.id && e.value) was[e.id] = e.value; });
  const eng = tab === 'engineer', home = tab === 'home';
  $('nav').innerHTML = home ? '' : steps.map(s => `<button data-tab="${s[0]}" id="n-${s[0]}"${s[0] === tab ? ' aria-current="step"' : ''}>${s[1]}</button>`).join('');
  $('conn').innerHTML = `<button id="cai">${AI.inClaude ? 'AI: your Claude account' : AI.conn ? 'AI: ' + esc(AI.models.find(m => m.id === AI.conn.model)?.name || AI.conn.model) : 'Connect AI'}</button>${claudeApp ? '' : `<button id="cgh">${GH.c ? 'GitHub: ' + esc(GH.c.login) : 'Connect GitHub'}</button>`}`;
  $('main').hidden = eng; $('foot').hidden = eng; $('eng').hidden = !eng; $('stage').hidden = home;
  if (!eng) { $('main').className = home ? 'home' : (P.device === 'web' ? 'webbed' : 'phoned') + (tab === 'demo' ? ' first' : ''); $('work').innerHTML = V[tab](); if (!top) for (const i in was) { const e = $(i); if (e && !e.value) e.value = was[i]; } if (!home) tools(); else peek(); }
  if (top) scrollTo(0, 0); else if (f && $(f)) $(f).focus({ preventScroll: true }); progress();
}
let peekDemo;
const peek = async () => { const b = $('peek'); if (!b || innerWidth < 861) return; if (!sampleHtml) return; peekDemo?.ro.disconnect(); peekDemo = new Demo(b); peekDemo.load(sampleHtml, 'phone', { rules: rulesOf(SAMPLE), nums: fakeNumbers(SAMPLE), marks: false, screen: 'home' }); };
async function go(t, id) {
  err = note = ''; del = ''; if (id) { P = id === 'sample' ? structuredClone({ ...SAMPLE, versions: [{ html: sampleHtml, note: 'First version', at: 0 }] }) : all.find(x => x.id === id); dom = inbox = null; ui.marks = false; }
  if (t !== 'home' && !P) t = 'home'; tab = t; const h = t === 'home' ? '' : '#' + t; if (location.hash !== h) history.replaceState(null, '', location.pathname + h);
  draw(1); if (t === 'home') return; if (t === 'engineer') { $('eng').srcdoc = await GH.page(P); return; } if (demo.pid !== P.id + P.cur) { demo.pid = P.id + P.cur; mount(); }
}

/* ---------- Connecting ---------- */
function dialog(kind, msg = '') {
  const d = $('dlg'), x = kind === 'ai' ? (claudeApp && !AI.inClaude ? `<h2 id="dt">Claude isn’t ready yet</h2><p>This version uses your own Claude account. Make sure you’re signed in to Claude, wait a few seconds and try again.</p><div><button class="go" value="x">Close</button></div>` : AI.inClaude ? `<h2 id="dt">AI is ready</h2><p>Handover uses your own Claude account here. There’s nothing to set up.</p><div><button class="go" value="x">Close</button></div>`
  : AI.conn ? `<h2 id="dt">Your AI</h2><p>Connected through ${esc(AI.names[AI.conn.kind])}.</p><label for="model">Model</label><select id="model">${(AI.models.length ? AI.models : [{ id: AI.conn.model, name: AI.conn.model }]).map((m, i) => `<option value="${esc(m.id)}"${m.id === AI.conn.model ? ' selected' : ''}>${esc(m.name)}${m.cost ? `, about $${m.cost < .1 ? m.cost.toFixed(2) : m.cost.toFixed(1)} a demo` : ''}</option>`).join('')}</select><p class="small soft">${AI.models.some(m => m.cost) ? 'Costs are our estimate from the listed prices. The service charges you directly.' : 'The service charges you directly for what you use.'}</p><div class="row"><button class="go" value="x">Done</button><button class="alt" type="button" id="aioff">Disconnect</button></div>`
  : `<h2 id="dt">Connect an AI</h2><p>The AI builds the demo. You pay the AI service directly for what you use. Handover adds nothing.</p>${msg ? `<div class="err" role="alert">${esc(msg)}</div>` : ''}<div class="box" style="background:var(--pick)"><b>Easiest: sign in once</b><p>OpenRouter gives you Claude, OpenAI and Google models on one account. You’ll need a little credit there.</p><div><button class="go" type="button" id="or">Continue with OpenRouter</button></div></div>
  <details${msg ? ' open' : ''}><summary>I have my own Claude or OpenAI key</summary><div style="display:grid;gap:12px"><select id="kkind" aria-label="Which service"><option value="anthropic">Claude</option><option value="openai">OpenAI</option></select><input type="password" id="akey" autocomplete="off" placeholder="Paste your key" aria-label="Your key"><p class="small soft">The key stays in this browser and is sent only to that service. Set a spending limit on it. Don’t do this on a shared computer. <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener">Get a Claude key</a> or <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener">an OpenAI key</a>.</p><div><button class="alt" type="button" id="usekey">Use this key</button></div></div></details><div><button class="txt" value="x">Not now</button></div>`)
  : GH.c ? `<h2 id="dt">GitHub</h2><p>Publishing to <a href="https://github.com/${esc(GH.c.repo)}" target="_blank" rel="noopener">${esc(GH.c.repo)}</a>.</p><div class="row"><button class="go" value="x">Done</button><button class="alt" type="button" id="ghoff">Disconnect</button></div>`
  : `<h2 id="dt">Connect GitHub</h2><p>GitHub hosts your links for free and can hold the tasks. You do this once.</p>${msg ? `<div class="err" role="alert">${esc(msg)}</div>` : ''}<ol class="steps">
  <li><div><b>Have a GitHub account</b><a class="small" href="https://github.com/signup" target="_blank" rel="noopener">I don’t have one yet</a></div></li>
  <li><div><b>Make a place for your demos</b><span>The page opens filled in. Press “Create repository” at the bottom and come back.</span><a class="alt" id="mkrepo" href="${GH.newRepo('demos')}" target="_blank" rel="noopener">Open GitHub</a><label for="repo" class="small">If you changed the name, write it here</label><input type="text" id="repo" value="demos"></div></li>
  <li><div><b>Make a key for that place only</b><span>Also filled in. Under “Repository access”, choose “Only select repositories” and pick <b>demos</b>. Then press “Generate token” and copy it.</span><a class="alt" href="${esc(GH.newKey())}" target="_blank" rel="noopener">Make the key</a></div></li>
  <li><div><b>Paste the key</b><input type="password" id="gkey" autocomplete="off" placeholder="github_pat_…" aria-label="GitHub key"><span class="small soft">It stays in this browser and is sent only to GitHub. It stops working after 90 days.</span></div></li></ol><div class="row"><button class="go" type="button" id="ghon">Connect</button><button class="txt" value="x">Not now</button></div>`;
  d.innerHTML = `<form method="dialog">${x}</form>`; if (!d.open) d.showModal(); d.dataset.k = kind;
}
const busy = async (b, t, f) => { const w = b.textContent; b.disabled = true; b.textContent = t; try { return await f(); } finally { if (b.isConnected) { b.disabled = false; b.textContent = w; } } };
const after = () => { $('dlg').close(); draw(); const f = later; later = null; f?.(); };
$('dlg').addEventListener('close', () => { if (!AI.ready() || !GH.c) later = null; draw(); });

/* ---------- Publishing ---------- */
const say = s => { if (job) { job.say = s; draw(); } };
async function online(kind, f) { if (job) return; err = ''; job = { kind, say: 'Starting' }; draw(); try { await f(); } catch (e) { err = e instanceof Friendly ? e.message : 'Something went wrong: ' + e.message; if (!(e instanceof Friendly)) console.error(e); } job = null; await save(); draw(); if (err) scrollTo(0, 0); }
const publish = async () => { if (!GH.c) { later = publish; return dialog('gh'); } if (P.sample) await save(); online('pub', () => GH.publish(P, say)); };
const message = () => { const o = openQuestions(P).length; return `Hi, here’s ${P.plan.title}, the feature I’d like us to build:\n${P.pub.url}\n\nTry the demo first. The rules and tasks are beside it, and anything fake is marked in pink.${o ? ` ${o === 1 ? 'One question needs' : o + ' questions need'} your view.` : ''}`; };
async function download(name, text) { try { if (claudeApp) { saver ??= await claude.use('downloads'); if (!saver) throw 0; await saver.save({ filename: name, data: new Blob([text], { type: 'text/html' }) }); } else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/html' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); } } catch { err = 'The file wasn’t saved. Try again.'; draw(); } }
async function domain(check) {
  const d = dom.d, L = GH.c.login; err = '';
  try {
    if (!check) { dom.busy = 'Checking the address'; draw(); const [t, ok] = await Promise.all([DNS.taken(d.base, d.tld), DNS.points(d, L)]); dom.taken = ok ? true : t; dom.rec = DNS.records(d, L); dom.busy = ''; if (ok) return domain(true); return draw(); }
    dom.busy = 'Looking for the record'; draw(); const ok = await DNS.points(d, L); dom.busy = '';
    if (ok === null) { dom.msg = 'Couldn’t check right now. Try again in a minute.'; return draw(); } if (!ok) { dom.set = true; dom.msg = 'Not visible yet. This can take from a few minutes to a day after you add it.'; return draw(); }
    dom.taken = true; let s = await GH.pages(); if (s?.cname !== d.full) { dom.busy = 'Telling GitHub'; draw(); await GH.setDomain(d.full); dom.busy = ''; s = await GH.pages(); }
    dom.set = true; const st = s?.https_certificate?.state;
    if (st === 'approved' || s?.https_enforced) { if (!s.https_enforced) await GH.call(`/repos/${GH.c.repo}/pages`, { method: 'PUT', body: { cname: d.full, https_enforced: true } }).catch(() => {}); dom.live = true; dom.msg = ''; P.pub.stamp = ''; await save(); } else dom.msg = 'The record is right. GitHub is now making the secure certificate, which can take up to a day. Check again later.';
  } catch (e) { dom.busy = ''; err = e instanceof Friendly ? e.message : 'Something went wrong: ' + e.message; } draw();
}
const shrink = f => new Promise((r, j) => { const i = new Image(), u = URL.createObjectURL(f); i.onload = () => { const k = Math.min(1, 1300 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); r(c.toDataURL('image/jpeg', .82)); }; i.onerror = () => j(new Friendly('That picture couldn’t be opened. Use a PNG or JPG.')); i.src = u; });
const addPics = async fs => { try { for (const f of [...fs].filter(f => f.type.startsWith('image/')).slice(0, 4 - draft.images.length)) draft.images.push(await shrink(f)); err = ''; } catch (e) { err = e.message; } saveDraft(); draw(); };
function talk() { if (rec) return rec.stop(); const R = window.SpeechRecognition || window.webkitSpeechRecognition; rec = new R(); rec.continuous = rec.interimResults = true; rec.lang = navigator.language; const base = draft.text ? draft.text.trim() + ' ' : ''; rec.onresult = e => { draft.text = base + [...e.results].map(r => r[0].transcript).join(''); $('brief').value = draft.text; }; rec.onerror = e => { err = e.error === 'not-allowed' ? 'The microphone is blocked. Allow it in your browser, or type.' : 'Couldn’t hear anything. Try again, or type.'; }; rec.onend = () => { rec = null; saveDraft(); draw(); }; rec.start(); draw(); }
async function bring(f) { try { const t = await f.text(), d = /type="application\/json">([\s\S]*?)<\/script>/.exec(t), o = JSON.parse(d ? d[1] : t); if (!o?.plan?.questions || !o.versions?.[0]?.html) throw 0; o.plan = cleanPlan(JSON.stringify(o.plan)); P = { id: crypto.randomUUID(), at: Date.now(), product: String(o.product || ''), device: o.device === 'web' ? 'web' : 'phone', brief: { text: o.plan.goal, device: o.device, product: o.product }, plan: o.plan, ans: o.ans || {}, own: o.own || {}, versions: [{ html: String(o.versions[0].html), note: 'Opened from a file', at: Date.now() }], cur: 0 }; await save(); dom = inbox = null; go('demo'); } catch { err = 'That isn’t a Handover file.'; draw(); } }

/* ---------- Everything you can press ---------- */
const copy = (b, s) => { const w = b.textContent; Promise.resolve(s).then(t => navigator.clipboard.writeText(t)).then(() => { b.textContent = 'Copied'; }, () => { b.textContent = 'Copying is blocked here'; }).then(() => setTimeout(() => { if (b.isConnected) b.textContent = w; }, 1600)); };
const restore = async i => { P.versions[P.cur].plan ??= P.plan; P.cur = i; P.plan = P.versions[i].plan || P.plan; note = 'Showing: ' + P.versions[i].note; await save(); demo.pid = P.id + P.cur; mount(); draw(); };
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, i = b.id;
  if (i === 'logo') return go('home'); if (d.tab) return go(d.tab); if (d.open) return go('demo', d.open);
  if (d.del) { if (del !== d.del) { del = d.del; return draw(); } all = all.filter(x => x.id !== d.del); mem.delete(d.del); await tx('readwrite', s => s.delete(d.del)); del = ''; return draw(); }
  if (d.rm) { draft.images.splice(+d.rm, 1); saveDraft(); return draw(); }
  if (d.scr) { ui.off = false; demo.set({ offline: false }); demo.set({ screen: d.scr }); tools(); if (innerWidth < 691) $('stage').scrollIntoView(); return; }
  if (d.see) { see(P.plan.questions.find(q => q.id === d.see)); $('stage').scrollIntoView(); return; }
  if (d.ver) return restore(+d.ver);
  if (d.apply) { const q = P.plan.questions.find(q => q.id === d.apply), t = P.own[q.id]; if (!t) return; tab = 'demo'; draw(1); return change(`Apply this decision, and keep the other answers to this question working.\nQuestion: ${q.q}\nAnswer: ${t}\nShow this answer in place of the option "${q.options[0].id}".`); }
  if (d.reply) { const t = $('r-' + d.reply).value.trim(); if (t) busy(b, 'Sending', async () => { try { await GH.reply(P, d.reply, t); inbox = inbox.filter(m => m.n != d.reply); } catch (x) { err = x.message; } draw(); }); return; }
  const A = {
    make: build, stop: () => job?.ctl.abort(), noerr: () => { err = ''; draw(); }, talk, send: () => change($('ask').value), undo: () => restore(P.cur - 1),
    fix: () => change('Some screens or answers do not work properly. Go through every screen, every answer and the offline state, and fix anything that is broken, blank or cut off.'),
    cai: () => { AI.refresh().then(() => $('dlg').open && $('dlg').dataset.k === 'ai' && AI.conn && dialog('ai')); dialog('ai'); }, cgh: () => dialog('gh'), or: () => { saveDraft(); store.set('resume', later === build); busy(b, 'Opening OpenRouter', () => AI.signIn()); },
    usekey: () => { const k = $('akey').value; if (!k.trim()) return $('akey').focus(); busy(b, 'Checking', async () => { try { await AI.connect($('kkind').value, k); after(); } catch (x) { dialog('ai', x.message); } }); },
    aioff: () => { AI.disconnect(); dialog('ai'); }, ghoff: () => { GH.disconnect(); dialog('gh'); },
    ghon: () => { const k = $('gkey').value; if (!k.trim()) return $('gkey').focus(); const n = $('repo').value || 'demos'; busy(b, 'Checking', async () => { try { await GH.connect(k, n); after(); } catch (x) { dialog('gh', x instanceof Friendly ? x.message : 'Something went wrong: ' + x.message); $('repo').value = n; } }); },
    pub: publish, cmsg: () => copy(b, message()), cbrief: () => copy(b, briefOf(P)), quick: () => copy(b, pack(shareable(P)).then(z => new URL('view.html', location.href).href.split('#')[0] + '#' + z)),
    file: async () => download(GH.slug(P.plan.title) + '.html', await GH.page(P)),
    tasks: () => { const r = $('trepo').value.trim().replace(/^.*github\.com\//, '') || GH.c.repo; online('tasks', async () => { await GH.makeTasks(P, r.includes('/') ? r : GH.c.login + '/' + r, say); }); },
    inbox: () => busy(b, 'Checking', async () => { try { inbox = await GH.replies(P); } catch (x) { err = x.message; } draw(); }),
    dgo: () => { const x = DNS.parse($('dname').value); if (!x) { err = 'That doesn’t look like a web address. Try something like auro.saturday.com.'; draw(); return scrollTo(0, 0); } dom = { d: x, rec: [] }; domain(); }, dcheck: () => { dom = { d: DNS.parse(d.host), rec: [] }; domain(); }, dset: () => domain(true), dback: () => { dom = null; draw(); }, dcopy: () => copy(b, dom.rec.map(r => `Type: ${r[0]}\nName: ${r[1]}\nValue: ${r[2]}`).join('\n\n'))
  }[i]; A?.();
});
document.addEventListener('input', e => { const t = e.target; if (t.id === 'brief') { draft.text = t.value; saveDraft(); } if (t.id === 'product') { draft.product = t.value; saveDraft(); } if (t.dataset.own) { P.own[t.dataset.own] = t.value.trim(); clearTimeout(t._s); t._s = setTimeout(save, 500); } if (t.id === 'repo') $('mkrepo').href = GH.newRepo(t.value.trim() || 'demos'); });
document.addEventListener('change', async e => { const t = e.target;
  if (t.name === 'device') { draft.device = t.value; saveDraft(); } else if (t.id === 'shots') addPics(t.files); else if (t.id === 'bring') t.files[0] && bring(t.files[0]); else if (t.id === 'model') AI.pick(t.value);
  else if (t.id === 'off') { ui.off = t.checked; demo.set({ offline: ui.off }); } else if (t.id === 'mk') { ui.marks = t.checked; demo.set({ marks: ui.marks }); }
  else if (t.type === 'radio' && P && tab === 'questions') { const q = P.plan.questions.find(q => q.id === t.name); P.ans[q.id] = t.value; see(q); draw(); if (t.value === 'own') $('own-' + q.id)?.focus(); const pid = demo.pid === P.id + P.cur; await save(); if (pid) demo.pid = P.id + P.cur; } });
document.addEventListener('paste', e => { if (tab === 'home' && !job && [...(e.clipboardData?.files || [])].some(f => f.type.startsWith('image/'))) { e.preventDefault(); addPics(e.clipboardData.files); } });
$('dlg').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); ({ akey: 'usekey', gkey: 'ghon', repo: 'ghon' })[e.target.id] && $({ akey: 'usekey', gkey: 'ghon', repo: 'ghon' }[e.target.id]).click(); } });
addEventListener('beforeunload', e => { if (job) e.preventDefault(); });

/* ---------- Start ---------- */
(async () => {
  try { sampleHtml = await (await fetch('sample.html?v=1')).text(); } catch {} await loadAll(); go('home');
  if (claudeApp) claude.use('sample').then(s => { if (s) AI.inClaude = s; draw(); });
  try { if (await AI.finishSignIn()) { draw(); if (store.get('resume') && draft.text) { store.set('resume', null); build(); } } else AI.refresh().then(() => AI.conn && !job && tab === 'home' && draw()); } catch (e) { err = e.message; draw(); }
})();
}
