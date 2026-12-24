import { html, Pic, Vid, Tag, Demo, useEffect, useRef } from './ui.js?v=7';
import { Presence } from './presence.js?v=7';
import VOICE from './voice.js?v=7';
import { Component } from './lib/preact.js?v=7';
import { read, write, watch } from './store.js?v=7';
import { NAME, SESSION, MODULE, MIN_SECONDS, MAX_EXITS, QUESTIONS, clock, secs } from './data.js?v=7';
import { media, live, openScreen, isDark, faces, loadFaces, meter, camShot, screenShot } from './media.js?v=7';
import { endCase } from './learner.js?v=7';

const MARKS = Array.from({ length: 27 }, (_, i) => ({ x: (i % 3) * 330 - 60 + (Math.floor(i / 3) % 2) * 120, y: Math.floor(i / 3) * 78 - 40 }));
const EMPTY = { status: 'none', t: 0, exits: 0, q: 0, events: [], lines: [] };
const SAID = { hello: 'Hello Priya. I am Mio. Take your time, and think out loud.', newq: 'Welcome back. Let us move to a new question.', back: 'Welcome back. Let us continue.', bye: 'That is everything from me. You can submit your interview whenever you are ready.', ...Object.fromEntries(QUESTIONS.map(q => [q.id, q.q])) };
// The words appear as Mio says them. Screen readers get the whole sentence at once.
const Ask = ({ id, at }) => {
  const box = useRef(), text = SAID[id] || '', words = text.split(' ');
  useEffect(() => {
    const el = box.current, sp = [...el.children]; let sum = 0; const w = words.map(x => (sum += x.length + 2 + (/[,.?]$/.test(x) ? 5 : 0))); let raf = 0;
    const f = () => { const p = at(id) * sum * 1.04 + 3; let left = 0; sp.forEach((x, i) => { const on = (i ? w[i - 1] : 0) <= p; x.classList.toggle('in', on); if (!on) left++; }); if (left) raf = requestAnimationFrame(f); }; f();
    return () => cancelAnimationFrame(raf);
  }, [id]);
  return html`<p class="sr" aria-live="polite">${text}</p><p ref=${box} key=${id} aria-hidden="true">${words.map((x, i) => html`<span key=${i}>${x} </span>`)}</p>`;
};
// Four small bars beside the learner's name, so they can see they are being heard.
const Heard = ({ read }) => { const r = useRef(); useEffect(() => { let raf = 0; const v = [0, 0, 0, 0], f = () => { const l = read(); [...r.current.children].forEach((b, i) => { v[i] += (l * [.6, 1, .8, .45][i] * (.75 + .25 * Math.sin(performance.now() / (70 + i * 23))) - v[i]) * .3; b.style.transform = `scaleY(${.18 + v[i] * .82})`; }); raf = requestAnimationFrame(f); }; f(); return () => cancelAnimationFrame(raf); }, []); return html`<i class="heard" ref=${r} aria-hidden="true"><i></i><i></i><i></i><i></i></i>`; };
const DARK_FOR = 3000, SECOND_FOR = 2000, GONE_FOR = 8000;

export class Interview extends Component {
  constructor() {
    super();
    const l = read('live', EMPTY), m = media();
    this.real = read('mode', 'sample') === 'real';
    this.cam = this.real && live(m.cam) ? m.cam : null; this.scr = this.real && live(m.scr) ? m.scr : null; this.mic = this.real && live(m.mic) ? m.mic : null;
    this.state = { ...l, phase: l.status === 'on' ? 'again' : l.status === 'open' ? 'gate' : 'none', count: 0, modal: '', say: 'Listening to you', talk: false, camMode: 'good', toast: '', hint: '', full: false, clip: l.status === 'on' ? 'back' : 'hello' };
    this.audio = new Audio(); this.ts = new Set();
  }
  componentDidMount() {
    document.title = 'Trumio: Mio Interview';
    const on = (t, e, f) => { t.addEventListener(e, f); (this.off = this.off || []).push(() => t.removeEventListener(e, f)); };
    this.off = [watch(() => { if (read('live', null) === null) window.close(); })];
    on(window, 'blur', () => this.maybeLeft()); on(document, 'visibilitychange', () => document.hidden ? this.maybeLeft() : this.maybeBack()); on(window, 'focus', () => this.maybeBack());
    on(document, 'fullscreenchange', () => { const full = !!document.fullscreenElement, was = this.state.full; this.set({ full }); if (was && !full) this.later(() => { if (this.running() && !document.fullscreenElement) this.leave('full'); }, 250); });
    on(window, 'offline', () => this.trouble('net')); on(window, 'online', () => { if (this.state.modal === 'net') this.set({ hint: 'You are back online.' }); });
    if (this.cam) { loadFaces().catch(() => {}); const t = this.cam.getVideoTracks()[0]; on(t, 'ended', () => this.dark()); }
    if (this.scr) this.watchScreen(this.scr);
    if (this.mic) { const t = this.mic.getAudioTracks()[0]; on(t, 'ended', () => this.trouble('mic')); on(t, 'mute', () => this.trouble('mic')); }
    this.tick = setInterval(() => { if (this.running()) this.save({ t: this.state.t + 1 }); }, 1000);
  }
  componentWillUnmount() { this.stop(); (this.off || []).forEach(f => f()); }
  stop() { clearInterval(this.tick); this.loop = false; this.ts.forEach(clearTimeout); this.audio.pause(); if (this.m) { this.m.stop(); this.m = null; } clearInterval(this.ear); }
  later(f, ms) { const id = setTimeout(() => { this.ts.delete(id); f(); }, ms); this.ts.add(id); return id; }
  set(o) { this.setState(o); Object.assign(this.state, o); }
  save(o) { this.set(o); const { t, exits, q, events, lines, status } = { ...this.state, ...o }; write('live', { t, exits, q, events, lines, status }); }
  running() { const s = this.state; return s.status === 'on' && s.phase === 'on' && !s.modal && !this.away; }

  /* start */
  async begin() {
    try { await document.documentElement.requestFullscreen(); } catch (e) { /* the browser refused; carry on in the window */ }
    this.set({ full: !!document.fullscreenElement });
    if (this.state.phase === 'again') { this.set({ phase: 'on' }); this.guard(); return this.next('newq'); }
    this.set({ phase: 'count', count: 3 });
    const down = n => n ? (this.set({ count: n }), this.later(() => down(n - 1), 1000)) : (this.save({ status: 'on' }), this.set({ phase: 'on', count: 0 }), this.guard(), this.hello());
    down(3);
  }
  hello() { this.line('Mio', SAID.hello); this.speak('hello', () => this.ask()); }

  /* Mio */
  line(who, t) { this.save({ lines: [...this.state.lines, { who, t }] }); this.later(() => { const e = document.querySelector('.lines'); if (e) e.scrollTop = e.scrollHeight; }, 30); }
  speak(id, then) {
    clearTimeout(this.sp); this.set({ talk: true, say: 'Mio is speaking', clip: id }); this.said = 0; const key = this.key = {};
    const end = () => { if (this.key !== key) return; this.key = null; clearTimeout(this.sp); this.set({ talk: false }); then && then(); };
    this.audio.onended = end; this.audio.src = `media/voice/${id}.mp3`; this.audio.play().catch(() => { this.sp = this.later(end, 2500); });
  }
  // How far Mio is through the current sentence, how loud it is right now, and how loud the learner is.
  progress = id => { if (id !== this.state.clip || !this.state.talk) return 1; const d = this.audio.duration; return d > 0 ? this.audio.currentTime / d : 0; };
  mine = () => {
    if (!this.running() || this.state.say !== 'Listening to you') return 0;
    if (this.m) return Math.max(0, Math.min(1, (this.m.level() - .006) * 11));
    if (this.mic) return 0; const e = performance.now() - (this.turn || 0) - 900; return e < 0 || e > 4500 ? 0 : (+VOICE.q1[Math.floor(e / 1000 * 30)] || 0) / 9;
  };
  feel = () => {
    const s = this.state; if (s.modal || this.away || s.phase === 'over') return { mode: 'pause', level: 0 };
    if (s.talk) return { mode: 'speak', level: (+(VOICE[s.clip] || '')[Math.floor(this.audio.currentTime * 30)] || 0) / 9 };
    return s.phase !== 'on' ? { mode: 'idle', level: 0 } : s.say === 'Listening to you' ? { mode: 'listen', level: this.mine() } : { mode: s.say === 'Mio is thinking' ? 'think' : 'idle', level: 0 };
  };
  hush() { this.key = null; this.audio.pause(); clearInterval(this.ear); clearTimeout(this.sp); clearTimeout(this.an); this.set({ talk: false }); }
  ask() { const q = QUESTIONS[this.state.q]; if (!q) return this.bye(); this.line('Mio', q.q); this.speak(q.id, () => this.listen()); }
  bye() { this.line('Mio', SAID.bye); this.speak('bye', () => this.set({ say: 'All questions asked' })); }
  // The transcript shows sample answers. With a real microphone, Mio waits until you have spoken and then stopped.
  listen() {
    this.turn = performance.now(); this.set({ say: 'Listening to you' }); clearInterval(this.ear); clearTimeout(this.an);
    if (!this.mic) { this.an = this.later(() => this.answer(), 6500); return; }
    if (!this.m) this.m = meter(this.mic);
    let spoke = 0, quiet = 0;
    this.ear = setInterval(() => { if (this.m.level() > .015) { spoke++; quiet = 0; } else if (spoke > 10) quiet++; if (spoke > 10 && quiet > 24) { clearInterval(this.ear); this.answer(); } }, 100);
  }
  answer() {
    if (!this.running()) return; clearInterval(this.ear); clearTimeout(this.an);
    const q = QUESTIONS[this.state.q]; if (!q) return; this.line('You', q.a); this.save({ q: this.state.q + 1 }); this.set({ say: 'Mio is thinking' }); this.an = this.later(() => this.ask(), 1500);
  }
  next(voice) { if (voice === 'newq') this.save({ q: Math.min(QUESTIONS.length, this.state.q + 1) }); this.speak(voice, () => { const q = QUESTIONS[this.state.q]; if (voice === 'newq') this.ask(); else if (q) this.speak(q.id, () => this.listen()); else this.set({ say: 'All questions asked' }); }); }

  /* what gets marked */
  event(what, cam, img) { const e = { id: Math.random().toString(36).slice(2), s: this.state.t, what, cam, img }; this.save({ events: [...this.state.events, e] }); return e.id; }
  edit(id, o) { this.save({ events: this.state.events.map(e => e.id === id ? { ...e, ...o } : e) }); }
  pause(modal, o) { this.hush(); this.set({ modal, hint: '', toast: '', camMode: 'good', say: 'Paused', ...o }); }
  trouble(kind) { if (this.running()) this.pause(kind); }
  dark(sim) { if (!this.running()) return; this.sim = !!sim; this.event('Camera went dark. The interview paused.', 'black', sim ? undefined : camShot(this.video)); this.pause('cam', { camMode: 'black' }); }
  second(sim) { if (!this.running()) return; this.sim = !!sim; const img = sim ? undefined : camShot(this.video); this.event('A second person came into view.', 'second', img); this.pause('p2', { camMode: 'second', shot: img }); }
  notice(what, cam, text, img) { this.event(what, cam, img); this.set({ toast: text, camMode: cam }); this.later(() => this.set({ toast: '', camMode: this.state.modal ? this.state.camMode : 'good' }), 5000); }
  watchScreen(s) { const t = s.getVideoTracks()[0]; t.addEventListener('ended', () => { if (this.scr !== s || this.state.status !== 'on') return; this.scr = null; if (this.running()) this.unshared(); else this.lost = true; }); }
  unshared(sim) { this.sim = !!sim; this.event('Screen sharing stopped. The interview paused.', 'noscreen'); this.pause('scr'); }

  /* leaving the window: another tab, another app, minimising, or leaving full screen */
  maybeLeft() { clearTimeout(this.lv); this.lv = this.later(() => { if (this.running() && (document.hidden || !document.hasFocus())) this.leave('window'); }, 900); }
  leave(kind, fake) {
    const exits = this.state.exits + 1, third = exits >= MAX_EXITS;
    this.away = { at: Date.now() - (kind === 'window' ? 900 : 0), kind }; this.hush(); this.set({ say: 'Paused' });
    const id = this.event(third ? 'Left a third time. The interview ended.' : 'Left the interview window.', 'exit'); this.away.id = id; this.save({ exits });
    const snap = () => this.scr && !fake ? screenShot(this.scr).then(img => { if (img) this.edit(id, { img }); }) : Promise.resolve();
    if (third) { this.set({ phase: 'over' }); snap().then(() => this.finish()); return; }
    snap(); this.later(() => { if (this.away && this.away.id === id) snap(); }, 2500);
    if (fake) { this.away.at = Date.now() - fake * 1000; this.back(); } else if (kind === 'full' && document.hasFocus() && !document.hidden) this.back();
  }
  maybeBack() { if (this.away && !document.hidden) this.later(() => { if (this.away && !document.hidden && document.hasFocus()) this.back(); }, 60); }
  back() {
    const a = this.away; if (!a || this.state.phase === 'over') return; const n = Math.max(1, Math.round((Date.now() - a.at) / 1000)); this.away = null;
    this.edit(a.id, { what: a.kind === 'full' ? 'Left full screen.' : `Left the interview window for ${secs(n)}.` }); this.pause('exit', { gone: n, kind: a.kind });
  }

  /* the camera is looked at twice a second, faces once a second */
  async guard() {
    if (!this.cam || this.loop) return; this.loop = true; let darkAt = 0, twoAt = 0, goneAt = 0, seen2 = 0, n = 0, told = false;
    // Times are measured on the clock, so a slow laptop marks the same moments as a fast one.
    while (this.loop) {
      await new Promise(r => setTimeout(r, 450));
      if (!this.running() || !this.video) { darkAt = twoAt = goneAt = seen2 = 0; continue; }
      const now = Date.now();
      if (isDark(this.video)) { darkAt = darkAt || now; twoAt = goneAt = seen2 = 0; if (now - darkAt >= DARK_FOR) { darkAt = 0; this.dark(); } continue; } darkAt = 0;
      if (n++ % 2) continue; let f = null; try { f = await faces(this.video, .4, 288); } catch (e) { continue; } if (!f || !this.running()) continue;
      if (f.filter(x => x.score > .5 && x.h > .1).length > 1) { twoAt = twoAt || now; seen2++; goneAt = 0; if (seen2 > 1 && Date.now() - twoAt >= SECOND_FOR) { twoAt = seen2 = 0; this.second(); } }
      else if (!f.length) { twoAt = seen2 = 0; goneAt = goneAt || now; if (Date.now() - goneAt >= GONE_FOR && !told) { told = true; this.notice('Face not in view for 8 seconds.', 'away', 'We cannot see your face. Please face the camera. This moment has been marked.', camShot(this.video)); } }
      else { twoAt = goneAt = seen2 = 0; told = false; }
    }
  }

  async fix() { if (this.state.busy) return; this.set({ busy: true, hint: '' }); try { await this.repair(); } finally { this.set({ busy: false }); } }
  async repair() {
    const m = this.state.modal, sim = this.sim;
    if (m === 'cam' && !sim && this.cam) { if (!live(this.cam)) return this.set({ hint: 'The camera is disconnected. Plug it in and reopen the setup page.' }); if (isDark(this.video)) return this.set({ hint: 'Still dark. Open the shutter or uncover the camera.' }); }
    if (m === 'p2' && !sim && this.cam) { let f; try { f = await faces(this.video, .4, 288); } catch (e) { f = null; } if (f && f.filter(x => x.score > .5 && x.h > .1).length > 1) return this.set({ hint: 'We still see two people.' }); }
    if (m === 'net' && navigator.onLine === false) return this.set({ hint: 'You are still offline.' });
    if (m === 'mic' && this.mic && !this.sim && (!live(this.mic) || this.mic.getAudioTracks()[0].muted)) return this.set({ hint: 'We still cannot hear the microphone.' });
    if (m === 'scr' && !sim && this.real) { try { this.scr = await openScreen(); this.watchScreen(this.scr); } catch (e) { return this.set({ hint: e.kind ? 'Please choose “Entire screen”.' : 'Your screen is not shared yet.' }); } }
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) { try { await document.documentElement.requestFullscreen(); this.set({ full: true }); } catch (e) { /* stay in the window */ } }
    this.sim = false; this.set({ modal: '', camMode: 'good', shot: null, hint: '' });
    if (this.lost) { this.lost = false; return this.unshared(); }
    if (m === 'end') return this.next('back'); this.next(m === 'mic' || m === 'net' ? 'back' : 'newq');
  }
  finish() { this.stop(); this.away = null; this.save({ status: 'done' }); endCase(this.state.t, this.state.events); this.set({ phase: 'over', modal: '' }); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); if (this.state.exits < MAX_EXITS) setTimeout(() => window.close(), 1200); }

  dialog() {
    const s = this.state, two = s.exits >= 2, short = s.t < MIN_SECONDS;
    return { exit: { g: [two ? 'bad' : 'warn', `Exit ${s.exits} of 3`], t: two ? 'Final warning' : s.kind === 'full' ? 'You left full screen' : 'You left the interview window', d: (s.kind === 'full' ? '' : `You were away for ${secs(s.gone || 1)}. `) + (two ? 'The reviewer will see what was on your screen. If you leave once more, the interview ends.' : 'It is marked in your session record. Mio will continue with a new question.'), a: 'Return to the interview' },
      cam: { g: ['bad', 'Interview paused'], t: 'Your camera went dark', d: 'The clock is stopped and this moment is marked. Get your picture back to continue. Mio will then ask a new question.', a: 'Check my camera again' },
      p2: { g: ['bad', 'Interview paused'], t: 'Someone else is in view', d: 'This moment is marked. You need to be alone to continue. Mio will then ask a new question.', a: 'I am alone now', pic: 1 },
      scr: { g: ['bad', 'Interview paused'], t: 'Your screen is no longer shared', d: 'The clock is stopped and this moment is marked. Share your entire screen to continue. Mio will then ask a new question.', a: 'Share my screen again' },
      mic: { g: ['warn', 'Interview paused'], t: 'We cannot hear you', d: 'The clock is stopped and this does not count against you. Check that you are not on mute.', a: 'Test microphone again' },
      net: { g: ['warn', 'Interview paused'], t: 'Your connection dropped', d: 'This does not count against you. We are reconnecting, and Mio will pick up where you stopped.', a: 'Reconnect' },
      end: short ? { g: ['warn', clock(s.t) + ' so far'], t: 'Too short to be scored', d: 'An interview needs at least 10 minutes to get a score. Would you like to keep going?', a: 'Keep going', b: 'Leave without a score', f: () => this.finish() } : { g: ['info', clock(s.t)], t: 'Finish this interview?', d: 'You will not be able to add to your answers after this.', a: 'Submit interview', fa: () => this.finish(), b: 'Keep going', f: () => this.fix() } }[s.modal];
  }
  render(_, s) {
    if (s.phase === 'none') return html`<div class="dark" style="position:fixed"><div class="orb"><${Presence} read=${() => ({ mode: 'pause', level: 0 })} /></div><h1>No interview is open</h1><p>Start it from the learner page.</p></div>`;
    const m = s.modal && this.dialog(), tone = s.exits === 0 ? 'calm' : s.exits === 1 ? 'warn' : 'bad', camera = (c) => this.cam ? html`<div class="flip"><${Vid} stream=${this.cam} onVideo=${c} /></div>` : html`<${Pic} mode=${s.camMode} fill />`;
    const stamp = html`<svg class="marks" aria-hidden="true" viewBox="0 0 800 520" preserveAspectRatio="xMidYMid slice"><g font-size="17" font-weight="600" fill="#FFF" transform="rotate(-18 400 260)">${MARKS.map((k, i) => html`<text key=${i} x=${k.x} y=${k.y}>${NAME} ${SESSION}</text>`)}</g></svg>`;
    const tries = s.phase === 'on' && !s.modal ? [['Leaves the window', () => this.leave('window', [14, 31, 9][s.exits])], ['Camera goes black', () => this.dark(true)], ['Second person appears', () => this.second(true)], ['Eyes off the screen', () => this.notice('Eyes away from the screen for 40 seconds.', 'away', 'Please keep your eyes on the screen. This moment has been marked.')], ['Stops sharing the screen', () => { if (this.running()) this.unshared(true); }], ['Microphone fails', () => { this.sim = true; this.trouble('mic'); }], ['Internet drops', () => this.trouble('net')], ['Next question', () => { this.hush(); this.answer(); }], ['Skip 10 minutes', () => this.save({ t: s.t + 600 })]] : [];
    return html`<div class=${'iv' + (s.phase === 'on' ? ' live' : '')}>
      <div class="bar"><div class="t"><img src="media/logo.png" alt="Trumio" /><b>Mio Interview</b><span>${MODULE}</span></div><div class="row" style="gap:8px"><span class=${'chip num ' + tone}>Window exits: ${s.exits} of 3</span><span class="chip num bad">REC ${clock(s.t)}</span></div></div>
      <div class="red"><b>YOU ARE BEING RECORDED.</b> Audio, video, screen and transcript are captured and reviewed by AI, and by a human reviewer wherever necessary. Leaving this window or getting outside help may invalidate this interview.</div>
      <main class="stage"><div class="call">
        <div class="ask"><span>${QUESTIONS.some(q => q.id === s.clip) ? 'Mio asks' : 'Mio'}</span><${Ask} key=${s.clip} id=${s.clip} at=${this.progress} /></div>
        <div class="tiles">
          <div class=${'tile you' + (s.camMode === 'good' ? '' : ' no') + (s.say === 'Listening to you' ? ' turn' : '')}>${camera(v => { this.video = v; })}${stamp}<div class="name"><b>${NAME}</b><${Heard} read=${this.mine} /><span>The reviewer sees this</span></div>${s.toast && html`<div class="toast" role="status">${s.toast}</div>`}</div>
          <div class=${'tile mio' + (s.talk ? ' talk' : s.modal || s.say === 'Paused' ? ' rest' : s.say === 'Listening to you' ? ' hears' : '')}><${Presence} read=${this.feel} label="Mio" /><div class="state" role="status" key=${s.say}>${{ 'Mio is speaking': 'Speaking', 'Mio is thinking': 'Thinking' }[s.say] || s.say}</div><div class="name"><b>Mio</b><span>AI interviewer</span></div></div>
        </div>
        <div class="ctrl"><span>You signed: my own answers, no outside help.</span><button type="button" class="stop" onClick=${() => { if (this.running()) this.pause('end'); }}>End interview</button></div></div>
        <div class="side"><h2>Live transcript</h2><div class="lines" tabindex="0" aria-label="Live transcript">${s.lines.map((l, i) => html`<div key=${i} class=${l.who === 'You' ? 'you' : ''}><b>${l.who}</b>${l.t}</div>`)}</div>
          <div class="srec"><b>Session record</b><div><span class="num">00:00</span><span>Recording started</span></div>${s.events.slice(-3).map(e => html`<div key=${e.id} class="m"><span class="num">${clock(e.s)}</span><span>${e.what}</span></div>`)}</div></div></main>
      ${m && html`<div class="veil"><div class="dlg" role="alertdialog" aria-modal="true" aria-label=${m.t}><${Tag} tone=${m.g[0]}>${m.g[1]}<//><h2>${m.t}</h2>${m.pic && html`<${Pic} mode="second" img=${s.shot} />`}<div>${m.d}</div>${s.hint && html`<div class="hint" role="status">${s.hint}</div>`}<button type="button" class="btn" disabled=${s.busy} onClick=${m.fa || (() => this.fix())}>${s.busy && ['cam', 'p2'].includes(s.modal) ? 'Checking…' : m.a}</button>${m.b && html`<button type="button" class="link" onClick=${m.f}>${m.b}</button>`}</div></div>`}
      ${s.phase === 'count' && html`<div class="dark"><div class="view">${camera()}</div><div style="font-size:20px;font-weight:600">${NAME}, recording starts in</div><div class="big num">${s.count}</div><p>Camera, microphone and screen</p></div>`}
      ${(s.phase === 'gate' || s.phase === 'again') && html`<div class="dark"><div class="orb"><${Presence} read=${this.feel} /></div><h1>${s.phase === 'gate' ? 'Your interview window is open' : 'Continue your interview'}</h1><p>${s.phase === 'gate' ? 'It fills your whole screen. From now on, leaving this window is marked.' : 'Mio will ask a new question.'}</p>${this.scr && html`<p>If your browser shows a small “sharing your screen” bar, press Hide on it first.</p>`}<button type="button" class="btn lg" onClick=${() => this.begin()}>${s.phase === 'gate' ? 'Go full screen and begin' : 'Go full screen and continue'}</button></div>`}
      ${s.phase === 'over' && html`<div class="dark"><div class="orb"><${Presence} read=${this.feel} /></div><h1>${s.exits >= MAX_EXITS ? 'Your interview has ended' : 'Your interview is submitted'}</h1><p>${s.exits >= MAX_EXITS ? 'You left the interview window three times. The next steps are on your Trumio page.' : 'This window will close.'}</p><button type="button" class="btn" onClick=${() => window.close()}>Close this window</button></div>`}
      ${s.phase === 'on' && html`<${Demo} tries=${tries} inWindow />`}</div>`;
  }
}
