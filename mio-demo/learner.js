import { html, useEffect, useRef, useState, useStore, Pic, Vid, Tag, Waves, Mark, Head, Demo } from './ui.js?v=11';
import { read, write, patch } from './store.js?v=11';
import { sort, LIMITS } from './lanes.js?v=11';
import { Presence } from './presence.js?v=11';
import { NAME, FIRST, SESSION, MODULE, MIN_SECONDS, MAX_EXITS, QUESTIONS, FOLLOW, QUIZ, MARKED, FINE, FRESH, SCORE, clock, now } from './data.js?v=11';
import { media, live, stopAll, openCamera, openMic, openScreen, isDark, faces, loadFaces, meter, speed, system } from './media.js?v=11';

const get = () => read('learner', FRESH), put = o => patch('learner', FRESH, o);
const real = () => read('mode', 'sample') === 'real';
const log = (what, o) => { const l = get(); put({ log: [...l.log.filter(e => e.what !== what), { at: now(), what }], ...o }); };
const pass = (id, what, d) => { const l = get(); log(what, { ck: { ...l.ck, [id]: { v: 'ok', d } } }); };
const setCk = (id, o) => put({ ck: { ...get().ck, [id]: o } });
const go = screen => { put({ screen }); setTimeout(() => { scrollTo(0, 0); const w = document.querySelector('.work'); if (w) w.scrollTop = 0; }, 20); };
const wait = ms => new Promise(r => setTimeout(r, ms));
const blocked = e => e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');

/* ---------- the six checks ---------- */
async function device() {
  setCk('device', { v: 'run' }); await wait(700);
  if (!real()) return pass('device', 'Device: one screen connected', 'Supported. One screen connected.');
  const s = system();
  if (s.phone) return setCk('device', { v: 'bad', e: 'This looks like a phone or tablet.', f: 'Please use a laptop or desktop.' });
  if (s.extended) return setCk('device', { v: 'bad', e: 'A second screen is connected.', f: 'Unplug it to continue.' });
  pass('device', s.extended === false ? 'Device: one screen connected' : 'Device supported', s.extended === false ? s.os + ' is supported. One screen connected.' : s.os + ' is supported. This browser cannot count screens.');
}
async function browser() {
  setCk('browser', { v: 'run' }); await wait(600);
  if (!real()) return pass('browser', 'Browser supported', 'Supported and up to date.');
  const s = system(); if (!s.chromium) return setCk('browser', { v: 'bad', e: s.browser + ' is not supported.', f: 'Please open this page in Chrome or Edge.' });
  pass('browser', 'Browser supported', s.browser + ' is supported.');
}
async function net() {
  setCk('net', { v: 'run' });
  if (!real()) { await wait(900); return pass('net', 'Connection good', 'Good. 42 Mbps.'); }
  try { const m = await speed(); if (m < 2) return setCk('net', { v: 'bad', e: 'Your connection is slow.', f: 'About ' + m.toFixed(1) + ' Mbps. Move closer to the router or try another network.' }); pass('net', 'Connection good', 'Good. About ' + (m > 10 ? Math.round(m) : m.toFixed(1)) + ' Mbps.'); }
  catch (e) { setCk('net', { v: 'bad', e: 'We could not reach the internet.', f: 'Check your connection.' }); }
}
async function camera() {
  if (!real()) return setCk('cam', { v: 'on', pic: 'low', e: 'Your camera is too low.', f: 'We see the ceiling, not your eyes. Raise the laptop on a few books.' });
  setCk('cam', { v: 'run' });
  try { await openCamera(); setCk('cam', { v: 'on', say: 'Looking for your face…' }); }
  catch (e) { setCk('cam', { v: 'bad', e: blocked(e) ? 'The camera is blocked.' : 'We cannot find a camera.', f: blocked(e) ? 'Allow it from the icon in the address bar.' : 'Connect one, or close other apps that are using it.' }); }
}
async function share() {
  if (!real()) { setCk('share', { v: 'run' }); await wait(900); return pass('share', 'Entire screen shared', 'Entire screen shared.'); }
  setCk('share', { v: 'run' });
  try { const s = await openScreen(); pass('share', 'Entire screen shared', 'Entire screen shared.'); s.getVideoTracks()[0].addEventListener('ended', () => { if (get().screen !== 'live' && get().screen !== 'done') { const c = { ...get().ck }; c.share = { v: 'bad', e: 'Screen sharing stopped.', f: 'Share again and choose “Entire screen”.' }; put({ ck: c }); if (['rules', 'ready'].includes(get().screen)) go('check'); } }); }
  catch (e) { setCk('share', { v: 'bad', e: e.kind === 'browser' ? 'You shared one tab.' : e.kind ? 'You shared one window.' : 'Your screen is not shared.', f: 'Share again and choose “Entire screen”.' }); }
}
async function mic() {
  setCk('mic', { v: 'run' });
  if (!real()) { await wait(1900); return pass('mic', 'Microphone heard', 'We heard you clearly.'); }
  try { await openMic(); setCk('mic', { v: 'on' }); } catch (e) { setCk('mic', { v: 'bad', e: blocked(e) ? 'The microphone is blocked.' : 'We cannot find a microphone.', f: blocked(e) ? 'Allow it from the icon in the address bar.' : 'Connect one and check again.' }); }
}

/* Live camera guidance. Passes after about two steady seconds with one face in the frame. */
const CamView = ({ ok }) => {
  const v = useRef(), [say, setSay] = useState('Looking for your face…');
  useEffect(() => {
    if (ok) return; let on = true, good = 0, none = 0;
    (async () => {
      try { await loadFaces(); } catch (e) { if (on) setCk('cam', { v: 'bad', e: 'The face check could not load.', f: 'Check your connection.' }); return; }
      while (on) {
        const t = Date.now(); let m;
        if (isDark(v.current)) { m = 'We cannot see you. Open the camera shutter or turn on a light.'; good = 0; }
        else {
          let f = null; try { f = await faces(v.current); } catch (e) { f = null; }
          if (!on) return;
          if (!f) m = 'Starting the camera…';
          else if (!f.length) { none++; if (none > 1) good = 0; m = 'We cannot find your face. Sit facing the camera.'; }
          else if (f.length > 1) { good = 0; m = 'More than one person is in view. You need to be alone.'; }
          else { none = 0; const a = f[0]; if (a.y > .72) { good = 0; m = 'Your camera is too low. Raise the laptop on a few books.'; } else if (a.y < .2) { good = 0; m = 'Your camera is too high. Tilt it down a little.'; } else if (a.h < .16) { good = 0; m = 'Move closer to the camera.'; } else if (Math.abs(a.x - .5) > .27) { good = 0; m = 'Move to the middle of the picture.'; } else { good++; m = 'Good. Hold still…'; } }
        }
        setSay(m);
        if (good >= 4) { on = false; return pass('cam', 'Camera on, face in view', 'Full face visible, camera at eye level.'); }
        await wait(Math.max(120, 550 - (Date.now() - t)));
      }
    })();
    return () => { on = false; };
  }, [ok]);
  return html`<div class=${'view flip' + (ok ? ' ok' : '')}><${Vid} stream=${window.__media.cam} onVideo=${x => { v.current = x; }} /><svg class="oval" aria-hidden="true" viewBox="0 0 640 400"><ellipse cx="320" cy="190" rx="112" ry="142" fill="none" stroke=${ok ? '#2FBF8A' : '#FFFFFF'} stroke-width="4" stroke-dasharray="14 11" /></svg>${!ok && html`<div class="cap" role="status">${say}</div>`}</div>`;
};
const MicView = () => {
  const [b, set] = useState(Array(22).fill(4));
  useEffect(() => {
    const m = meter(window.__media.mic); let heard = 0, n = 0;
    const iv = setInterval(() => { const l = m.level(); n++; if (l > .015) heard++; set(x => [...x.slice(1), Math.min(34, 4 + l * 260)]); if (heard >= 18) { clearInterval(iv); pass('mic', 'Microphone heard', 'We heard you clearly.'); } else if (n > 120) { clearInterval(iv); setCk('mic', { v: 'bad', e: 'We heard nothing.', f: 'Check that you are not on mute.' }); } }, 80);
    return () => { clearInterval(iv); m.stop(); };
  }, []);
  return html`<div class="bars" aria-hidden="true">${b.map((h, i) => html`<span key=${i} style=${{ height: h + 'px' }}></span>`)}</div>`;
};
const CAMI = html`<svg aria-hidden="true" width="28" height="24" viewBox="0 0 28 24"><rect x="2" y="4" width="16" height="16" rx="2.5" /><path d="M18 10L25 6V18L18 14" /></svg>`, SCRI = html`<svg aria-hidden="true" width="26" height="24" viewBox="0 0 26 24"><rect x="2" y="2" width="22" height="15" rx="2" /><path d="M8 22H18M13 17V22" /></svg>`;
const LIST = [
  { id: 'device', t: 'Device Check', d: 'Checking operating system, device and number of screens', b: 'Check Device', f: device },
  { id: 'browser', t: 'Browser Check', d: 'Verifying browser compatibility and settings', b: 'Check Browser', f: browser },
  { id: 'net', t: 'Connectivity Speed Test', d: 'Testing your internet connection speed', b: 'Start Test', f: net },
  { id: 'cam', t: 'Webcam Preview', d: 'One face, full picture, camera at eye level', b: 'Start Camera', f: camera },
  { id: 'share', t: 'Screen Sharing', d: 'Your entire screen must stay shared for the whole interview', b: 'Share Screen', f: share },
  { id: 'mic', t: 'Microphone Test', d: `Read aloud: “I am ${FIRST}, and these will be my own answers.”`, b: 'Test Microphone', f: mic }];
const Card = ({ c, s }) => {
  const v = s.v || '', ok = v === 'ok', run = v === 'run', isReal = real(), m = window.__media;
  const fix = c.id === 'cam' && !isReal ? () => pass('cam', 'Camera on, face in view', 'Full face visible, camera at eye level.') : c.f;
  let body = null;
  if (c.id === 'cam') body = isReal && !s.pic && live(m.cam) && (ok || v === 'on') ? html`<${CamView} ok=${ok} />` : ok || (v === 'on' && s.pic) ? html`<div class=${'view' + (ok ? ' ok' : '')}><${Pic} mode=${ok ? 'good' : s.pic} /></div>` : html`<div class="empty" style="height:170px">${CAMI}Click ‘Start Camera’ to begin video preview</div>`;
  if (c.id === 'share') body = ok ? html`<div class="view ok scr">${isReal && live(m.scr) ? html`<${Vid} stream=${m.scr} />` : html`<${Pic} mode="exit" />`}<div class="cap">This is your screen as the reviewer sees it. Close everything else.</div></div>` : html`<div class="empty" style="height:104px">${SCRI}Click ‘Share Screen’ and choose your entire screen</div>`;
  if (c.id === 'mic' && (v === 'on' || run)) body = isReal ? (v === 'on' ? html`<${MicView} />` : null) : html`<div class="bars" aria-hidden="true">${[8, 16, 24, 14, 26, 18, 10, 22, 28, 16, 20, 9, 24, 12, 18, 26, 14, 8].map((h, i) => html`<span key=${i} style=${{ height: h + 'px' }}></span>`)}</div>`;
  return html`<section class=${'check' + (ok ? ' ok' : s.e ? ' no' : '')}><div class="top"><div><b>${c.t}</b><div class="s muted d">${ok ? s.d : c.id === 'mic' && (v === 'on' || (run && !isReal)) ? 'Listening… ' + c.d : run ? 'Checking…' : c.d}</div></div>
    ${ok ? html`<span class="tag good">Passed</span>` : !s.e && v !== 'on' && html`<button type="button" class="btn sm" disabled=${run} onClick=${c.f}>${run ? 'Checking' : c.b}</button>`}</div>
    ${body}${s.e && html`<div class="err" role="status"><span><b>${s.e}</b> ${s.f}</span><button type="button" onClick=${fix}>${c.id === 'share' ? 'Share again' : 'I fixed it, check again'}</button></div>`}</section>`;
};

/* ---------- the four steps ---------- */
const Watch = ({ l }) => {
  const max = useRef(0);
  return html`<div class="stack" style="gap:16px"><h1>Watch this first</h1><p class="muted">73 seconds on what is recorded, how it is reviewed, and how to set up well. You need to finish it once before your first interview.</p>
    <video class="film" src="media/rules.mp4?v=11" poster="media/poster.jpg?v=11" controls playsinline preload="metadata" controlslist="nodownload noplaybackrate" disablepictureinpicture
      onTimeUpdate=${e => { const v = e.target; if (!v.seeking && v.currentTime <= max.current + 1.5) max.current = Math.max(max.current, v.currentTime); }}
      onSeeking=${e => { const v = e.target; if (!get().seen && v.currentTime > max.current + .6) v.currentTime = max.current; }}
      onEnded=${() => { if (!get().seen) log('Rules video watched to the end', { seen: true }); }}></video>
    <div class="row"><button type="button" class="btn" disabled=${!l.seen} onClick=${() => go('check')}>Continue to System Check</button><span class="s muted">${l.seen ? 'Watched. You can replay it any time.' : 'Unlocks when the video ends.'}</span></div></div>`;
};
const Check = ({ l }) => {
  const left = LIST.filter(c => (l.ck[c.id] || {}).v !== 'ok').length;
  return html`<div class="stack" style="gap:14px"><div><h1>System & Rules Check</h1><p class="muted" style="margin-top:8px">Before starting your interview, we need to verify that your system meets the requirements. All six checks must pass.</p></div>
    ${LIST.map(c => html`<${Card} key=${c.id} c=${c} s=${l.ck[c.id] || {}} />`)}
    <div class="row foot"><button type="button" class="btn" disabled=${left > 0} onClick=${() => go('rules')}>Proceed to Interview Rules</button><span class="s muted">${left ? left + (left === 1 ? ' check left' : ' checks left') : 'All six checks passed.'}</span></div></div>`;
};
const Rules = ({ l }) => {
  const quizOk = QUIZ.every((q, i) => l.quiz[i] === q.ok), signOk = l.sign.trim().toLowerCase().replace(/\s+/g, ' ') === NAME.toLowerCase(), ok = quizOk && signOk && l.agreed;
  return html`<div class="stack" style="gap:20px"><h1>Interview Rules</h1>
    <section class="alarm"><h2>Your recording will be reviewed by AI and human reviewers</h2><div>An AI reviewer goes through it, and a human reviewer steps in wherever necessary. If it shows outside help, your score goes on hold and the clip goes to your company with your name on it. They can mark this interview invalid. You would then start again with new questions.</div></section>
    <div class="two"><div><h2 style="color:#A82A32">What gets marked</h2><ul>${MARKED.map(t => html`<li key=${t}><${Mark} /><span>${t}</span></li>`)}</ul></div><div><h2 style="color:#0A6B4B">What is completely fine</h2><ul>${FINE.map(t => html`<li key=${t}><${Mark} ok /><span>${t}</span></li>`)}</ul></div></div>
    <div class="stack" style="gap:8px"><h2 style="font-weight:700">If you leave the interview window</h2><div class="ladder"><div class="warn"><b>Once</b>A warning</div><div style="background:#FBD9C0;color:#6B2A00"><b>Twice</b>Final warning</div><div style="background:#A82A32;color:#FFF"><b>Third time</b>Interview ends</div></div></div>
    <div class="stack" style="gap:8px"><h2 style="font-weight:700">After your interview</h2><div class="after"><div class="good"><b>Nothing unusual</b>Your score is released.</div><div class="warn"><b>Something is unclear</b>Mio asks you to explain some answers again. It takes about 5 minutes.</div><div class="bad"><b>Clear outside help</b>Your score goes on hold and a human reviewer checks.</div></div></div>
    <div class="stack" style="gap:14px"><h2 style="font-weight:700">Two quick questions</h2>${QUIZ.map((q, i) => { const a = l.quiz[i]; return html`<div key=${i} class="stack" style="gap:8px"><div style="font-weight:500">${q.t}</div><div class="opts">${q.o.map((t, k) => html`<button key=${k} type="button" aria-pressed=${a === k} class=${'opt' + (a === k ? (k === q.ok ? ' good' : ' bad') : '')} onClick=${() => put({ quiz: { ...get().quiz, [i]: k } })}>${t}</button>`)}</div>${a !== undefined && html`<div role="status" class="s" style=${{ color: a === q.ok ? '#0A6B4B' : '#A82A32' }}>${a === q.ok ? q.yes : q.no}</div>`}</div>`; })}</div>
    <section class="signbox stack" style="gap:12px"><h2 style="font-weight:700">Sign your interview</h2><div>I will answer on my own. No other person, no notes, no phone and no AI tool will help me.</div><label>Type your full name: ${NAME}<input type="text" value=${l.sign} autocomplete="off" spellcheck="false" onInput=${e => put({ sign: e.target.value })} /></label></section>
    <label class="tick"><input type="checkbox" checked=${l.agreed} onChange=${e => put({ agreed: e.target.checked })} />I understand and agree to the interview rules & proctoring requirements.</label>
    <div class="row"><button type="button" class="btn" disabled=${!ok} onClick=${() => { log('Rules signed by ' + NAME); go('ready'); }}>Sign and continue</button><span class="s muted">${ok ? '' : !quizOk ? 'Answer both questions to continue.' : !signOk ? 'Type your full name to sign.' : 'Tick the box to continue.'}</span></div></div>`;
};
const NEWLIVE = { kind: 'main', ask: [], answered: [], weak: false, status: 'open', t: 0, exits: 0, q: 0, events: [], lines: [] };
const openWindow = fresh => {
  const url = location.pathname + '#interview', w = window.open(fresh ? url : '', 'mio-interview', `popup=yes,left=0,top=0,width=${screen.availWidth},height=${screen.availHeight}`);
  if (!w) return false;
  try { if (!fresh && !w.location.href.includes('#interview')) w.location.href = url; w.focus(); } catch (e) { /* still loading */ }
  window.__iv = w; return true;
};
const Ready = () => {
  const [no, set] = useState(false);
  const start = () => { write('live', NEWLIVE); if (openWindow(true)) { put({ screen: 'live' }); set(false); } else set(true); };
  return html`<div class="stack" style="gap:18px"><h1 style="font-size:30px;font-weight:700">You are ready, ${FIRST}</h1><p class="muted">The interview opens in its own full-screen window. Recording starts after the countdown.</p>
    <div class="lanes">${['Your face', 'Your voice', 'Your entire screen'].map(t => html`<div key=${t}>${t}<small>Will be recorded</small></div>`)}</div>
    <div class="breath"><b>Take a breath.</b> You can pause, think aloud, ask Mio to repeat a question, or say you do not know. Mio listens for how you think.</div>
    ${no && html`<div class="err" role="alert"><span><b>Your browser blocked the interview window.</b> Allow pop-ups for this site from the address bar, then try again.</span><button type="button" onClick=${start}>Try again</button></div>`}
    <div><button type="button" class="btn lg" onClick=${start}>Start interview</button></div></div>`;
};

/* While the interview window is open, this page is locked. Closing that window counts as leaving. */
const Locked = () => {
  const L = useStore('live', NEWLIVE), [shut, set] = useState(false);
  useEffect(() => { const iv = setInterval(() => {
    const w = window.__iv, l = read('live', NEWLIVE); if (!w || !w.closed) return;
    window.__iv = null;
    if (l.status === 'open') { put({ screen: 'ready' }); return; }
    if (l.status !== 'on') return;
    const exits = l.exits + 1, third = exits >= MAX_EXITS, events = [...l.events, { type: 'exit', q: l.q, closed: 1, s: l.t, what: third ? 'Left a third time. The interview ended.' : 'Closed the interview window.', cam: 'exit' }], next = { ...l, exits, events, status: third ? 'done' : 'on' };
    write('live', next);
    if (third) conclude(next); else set(true);
  }, 500); return () => clearInterval(iv); }, []);
  return html`<main class="lockscreen"><div>${shut ? html`<${Tag} tone=${L.exits >= 2 ? 'bad' : 'warn'}>Exit ${L.exits} of 3<//><h1>You closed the ${L.kind === 'follow' ? 'follow-up' : 'interview'} window</h1><p>It is marked in your session record. ${L.exits >= 2 ? 'If you leave once more, the interview ends.' : L.kind === 'follow' ? 'Mio will ask the question again.' : 'Mio will continue with a new question.'}</p>` : html`<h1>Your ${L.kind === 'follow' ? 'follow-up' : 'interview'} is open in its own window</h1><p class="muted">This page is locked until it ends.</p>`}<div><button type="button" class="btn" onClick=${() => { if (openWindow(false)) set(false); }}>${shut ? 'Open it again' : 'Go to that window'}</button></div></div></main>`;
};
// The answers Mio asks about again: the ones given around each marked moment.
const pick = l => {
  const had = l.answered.map(id => QUESTIONS.findIndex(q => q.id === id)).filter(i => i >= 0), near = l.events.filter(e => e.type !== 'eyes' && !(e.type === 'face' && (e.secs || 0) < LIMITS.longFace)).map(e => { const before = had.filter(i => i <= e.q); return before.length ? Math.max(...before) : had[0]; });
  return [...new Set([...near, ...had, 0, 1].filter(i => i !== undefined))].slice(0, LIMITS.followQuestions).map(i => QUESTIONS[i].id);
};
// An interview or a follow-up has ended. The AI reviewer sorts it.
export const conclude = l => {
  if (l.kind === 'follow') {
    const me = read('me', {}), hard = l.events.some(e => ['exit', 'second', 'screen'].includes(e.type)) || sort(l.events).lane !== 'green', all = l.answered.length >= l.ask.length, ok = !l.weak && all && !hard;
    const pairs = l.ask.map(id => ({ q: FOLLOW[id].q, first: QUESTIONS.find(q => q.id === id).a, second: !l.answered.includes(id) ? 'No answer.' : l.weak ? FOLLOW[id].w : FOLLOW[id].a }));
    write('me', { ...me, pairs, events: [...me.events, ...l.events.map(e => ({ ...e, f: 1 }))], ...(ok ? { status: 'passed' } : { lane: 'red', status: 'waiting', why: !all ? 'The follow-up was not finished.' : l.weak ? 'The follow-up answers did not match the interview.' : 'Something was marked again during the follow-up.' }) });
    return put({ screen: 'done', out: 'checking' });
  }
  const r = sort(l.events); if (r.lane !== 'red' && l.t < MIN_SECONDS) return put({ screen: 'done', out: 'short', t: l.t });
  write('me', { id: 'me', name: NAME, module: MODULE, attempt: get().attempt, s: l.t, score: SCORE, level: '', note: '', events: l.events, ask: pick(l), ...r, status: { green: 'auto', amber: 'follow', red: 'waiting' }[r.lane] });
  put({ screen: 'done', out: 'checking', t: l.t });
};

/* ---------- after the interview ---------- */
const again = attempt => { stopAll(); write('live', NEWLIVE); put({ ...FRESH, attempt, seen: true, screen: 'check', log: [{ at: now(), what: 'Session opened' }] }); };
const CHECKS = ['Camera', 'Screen', 'Voice', 'Answers'];
const Checking = () => {
  const [n, set] = useState(0);
  useEffect(() => { const iv = setInterval(() => set(x => x + 1), 1050), t = setTimeout(() => put({ out: 'sorted' }), 4700); return () => { clearInterval(iv); clearTimeout(t); }; }, []);
  return html`<main class="result"><${Waves} /><section class="checking"><div class="orbbox"><${Presence} read=${() => ({ mode: 'think', level: 0 })} label="AI reviewer at work" /></div><div class="stack" style="gap:16px"><h1>The AI reviewer is going through your recording</h1><ul>${CHECKS.map((c, i) => html`<li key=${c} class=${n > i ? 'in' : ''}><${Mark} ok />${c}</li>`)}</ul></div></section></main>`;
};
const Done = ({ l }) => {
  const mine = useStore('me', null), [no, setNo] = useState(false), step = (a, b, c) => [['1. Trumio checks', ...a], ['2. Your company’s rule', ...b], ['3. You are told', ...c]];
  if (l.out === 'checking') return html`<${Checking} />`;
  const follow = () => { write('live', { ...NEWLIVE, kind: 'follow', ask: mine.ask }); if (openWindow(true)) { setNo(false); put({ screen: 'live' }); } else setNo(true); };
  let d;
  if (l.out === 'short' || !mine) d = { g: ['calm', 'Not scored'], t: 'This interview was too short to score', d: 'It lasted ' + clock(l.t || 0) + '. You can start again when you are ready, with new questions. This does not use up your retake.', a: 'Start again', f: () => again(l.attempt) };
  else {
    const third = mine.events.some(e => /third/.test(e.what) && !e.f), last = mine.attempt > 1, F = !!mine.pairs;
    d = { auto: { g: ['good', 'Score released'], t: 'Your score is released', d: mine.events.length ? 'A small moment was marked. It stays on your record, and it did not hold your score.' : 'Nothing was marked in your interview.', score: 1, why: mine.events.length },
      follow: { g: ['warn', 'One more step'], t: 'Mio would like to hear more', d: 'A moment in your interview was unclear. Mio will ask about ' + (mine.ask || []).length + ' of your answers again. Explain them in your own words. It takes about 5 minutes, and your score is released right after if your answers match.', why: 1, a: 'Start the follow-up', f: follow, cam: 1 },
      passed: { g: ['good', 'Score released'], t: 'Your score is released', d: 'Your follow-up matched what you said in the interview. Thank you for taking the time.', score: 1 },
      waiting: { g: ['warn', 'Score on hold'], t: third ? 'Your interview has ended' : F ? 'Your follow-up is submitted' : 'Your interview is submitted', d: (third ? 'You left the interview window three times. ' : F ? 'Some questions are still open after your follow-up. ' : 'Something was marked that a human reviewer needs to check. ') + 'Your score is on hold until that is done. Nothing has been decided yet.', s: step(['In progress', 'warn'], ['Only if confirmed', 'calm'], ['By email and here', 'calm']), why: 1 },
      cleared: { g: ['good', 'Score released'], t: 'Your score is released', d: 'Trumio looked at the marked moments and found no concern.', score: 1 },
      sent: { g: ['warn', 'Score on hold'], t: 'Your company is deciding', d: 'Trumio reviewed the recording and shared what it shows. Your company makes the final decision.', s: step(['Done', 'good'], ['In progress', 'warn'], ['By email and here', 'calm']), why: 1 },
      kept: { g: ['good', 'Score released'], t: 'Your score stands', d: 'Your company looked at the evidence and kept your score.', score: 1 },
      void: { g: ['bad', 'Marked invalid'], t: 'This interview was marked invalid', d: (mine.by === 'policy' ? 'Trumio reviewed the recording, and your company’s rule for this was applied. ' : 'Your company reviewed the evidence and made this decision. ') + (last ? 'There is no retake left. Please speak to your program manager.' : 'You can take the interview once more, with new questions.'), why: 1, a: last ? '' : 'Set up my retake', f: () => again(2) } }[mine.status];
  }
  return html`<main class="result"><${Waves} /><section><${Tag} tone=${d.g[0]}>${d.g[1]}<//><h1>${d.t}</h1><p>${d.d}</p>
    ${d.score && html`<div class="score"><b class="num">${mine.score}</b><span>out of 10<small>${MODULE}</small></span></div>`}
    ${d.s && html`<ol class="flow">${d.s.map(x => html`<li key=${x[0]} class=${x[2]}><b>${x[0]}</b><span>${x[1]}</span></li>`)}</ol>`}
    ${d.why && html`<div class="why"><h2>What was marked</h2>${mine.events.map((e, i) => html`<div key=${i}><span class="num">${clock(e.s)}</span><span>${e.f ? 'Follow-up: ' : ''}${e.what}</span></div>`)}${mine.pairs && mine.lane === 'red' && html`<div><span>Later</span><span>${mine.why}</span></div>`}</div>`}
    ${no && html`<div class="err" role="alert"><span><b>Your browser blocked the window.</b> Allow pop-ups for this site from the address bar, then try again.</span></div>`}
    ${d.a && html`<div class="row"><button type="button" class="btn lg" onClick=${d.f}>${d.a}</button>${d.cam && live(window.__media.cam) && html`<span class="s muted">Your camera and screen stay shared until the follow-up ends.</span>`}</div>`}</section></main>`;
};

const STEP = { watch: 0, check: 1, rules: 2, ready: 3 };
export const Learner = () => {
  const l = useStore('learner', FRESH), me = useStore('me', null);
  useEffect(() => {
    if (!get().log.length) put({ log: [{ at: now(), what: 'Session opened' }] });
    // After a page refresh the browser drops the camera, screen and microphone, so those checks run again.
    if (real() && ['check', 'rules', 'ready'].includes(get().screen)) { const ck = { ...get().ck }, m = window.__media; let lost = false; for (const [id, s] of [['cam', m.cam], ['share', m.scr], ['mic', m.mic]]) if (ck[id] && !ck[id].skip && !live(s)) { delete ck[id]; lost = true; } if (lost) put({ ck, screen: 'check' }); }
  }, []);
  // The camera stays on only while a follow-up is still to come.
  useEffect(() => { if (l.screen === 'done') { window.__iv = null; if (!(me && me.status === 'follow' && l.out !== 'short')) stopAll(); } }, [l.screen, l.out, me && me.status]);
  const ok = d => ({ v: 'ok', d, skip: 1 });
  const all = () => put({ ck: { device: ok('Supported. One screen connected.'), browser: ok('Supported and up to date.'), net: ok('Good. 42 Mbps.'), cam: ok('Full face visible, camera at eye level.'), share: ok('Entire screen shared.'), mic: ok('We heard you clearly.'), ...Object.fromEntries(Object.entries(get().ck).filter(e => e[1].v === 'ok')) } });
  const tries = l.screen === 'watch' && !l.seen ? [['Skip to the end of the video', () => log('Rules video watched to the end', { seen: true })]]
    : l.screen === 'check' ? [['Second screen connected', () => setCk('device', { v: 'bad', e: 'A second screen is connected.', f: 'Unplug it to continue.' })], ['Camera too low', () => setCk('cam', { v: 'on', pic: 'low', e: 'Your camera is too low.', f: 'We see the ceiling, not your eyes. Raise the laptop on a few books.' })], ['Camera black', () => setCk('cam', { v: 'on', pic: 'black', e: 'We cannot see you.', f: 'Open the camera shutter or choose another camera.' })], ['Shares one tab only', () => setCk('share', { v: 'bad', e: 'You shared one tab.', f: 'Share again and choose “Entire screen”.' })], ['Microphone silent', () => setCk('mic', { v: 'bad', e: 'We heard nothing.', f: 'Check that you are not on mute.' })], ['Pass everything', all]]
    : l.screen === 'rules' ? [['Fill everything in', () => put({ quiz: { 0: 1, 1: 0 }, sign: NAME, agreed: true })]] : [];
  const S = STEP[l.screen];
  return html`<${Head} role="learner" />${l.screen === 'live' ? html`<${Locked} />` : l.screen === 'done' ? html`<${Done} l=${l} />` : html`<main class="split">
    <div class="pane"><${Waves} /><div class="stack"><section class="card"><header><svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="#4338E0" stroke-width="1.5" stroke-linejoin="round"><path d="M8 4Q9 10 15 11Q9 12 8 18Q7 12 1 11Q7 10 8 4ZM15.5 1.5V6.5M13 4H18M17 14V18M15 16H19" /></svg>Mio Interview</header><div class="in"><div class="stack" style="gap:8px;min-width:0"><span class="pill">${l.attempt > 1 ? 'Retake. Last attempt' : 'First attempt'}</span><div style="font-size:16px;font-weight:500">Java OOP Design Conversation: Core Classes, Objects, and Abstractions</div><div class="over">OVERVIEW</div><div class="s muted">Talk through how you would design classes for a real system, and why.</div></div><div style="flex:none"><div style="font-weight:600">30 mins</div><div class="s muted">Duration</div></div></div></section>
      <section class="box stack" style="gap:10px"><h2>Your session record</h2><div><div style="font-weight:600">${NAME}</div><div class="xs muted">Session ${SESSION}. Saved with your result.</div></div><div>${l.log.map(e => html`<div key=${e.what} class="rec"><span>${e.at}</span><span>${e.what}</span></div>`)}</div><div class="xs muted">The review uses this same list.</div></section></div></div>
    <div class="work"><ol class="steps" aria-label="Steps">${['1. Watch', '2. System check', '3. Rules', '4. Start'].map((t, i) => html`<li key=${t} class=${(i <= S ? 'on' : '') + (i === S ? ' now' : '')} aria-current=${i === S ? 'step' : null}>${t}</li>`)}</ol>
      ${l.screen === 'watch' ? html`<${Watch} l=${l} />` : l.screen === 'check' ? html`<${Check} l=${l} />` : l.screen === 'rules' ? html`<${Rules} l=${l} />` : html`<${Ready} />`}</div></main>`}
    <${Demo} role="learner" tries=${tries} />`;
};
