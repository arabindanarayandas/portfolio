import { html, useEffect, useState } from './ui.js?v=11';
import { render } from './lib/preact.js?v=11';
import { read, write } from './store.js?v=11';
import { canReal, system } from './media.js?v=11';
import { startOver } from './ui.js?v=11';
import { Learner } from './learner.js?v=11';
import { Interview } from './interview.js?v=11';
import { Desk } from './desk.js?v=11';
import { RULES } from './lanes.js?v=11';

const Home = () => {
  const real = canReal() && !system().phone, start = mode => { startOver(); write('mode', mode); location.hash = 'learner'; }, going = !!read('learner', null);
  return html`<main class="home"><img src="media/logo.png" alt="Trumio" /><div><h1>Mio interview, end to end</h1><p class="lead">An internal demo of the new interview flow: rules video, system check, signature, interview window, the three lanes, Mio’s follow-up, Trumio review and client policy. All people and data are samples.</p></div>
    <div class="modes"><section><h2>Use my camera and screen</h2><p>The checks are real. Leave the window, cover the camera or bring a second person into view, and the demo notices.</p><p class="s muted">${real ? 'Best in Chrome or Edge on a laptop with one screen.' : 'This needs Chrome or Edge on a laptop.'}</p><button type="button" class="btn" disabled=${!real} onClick=${() => start('real')}>Start with my camera</button></section>
      <section><h2>Use sample pictures</h2><p>No camera or microphone needed. Every check passes with drawn pictures, and you trigger each event yourself.</p><p class="s muted">Good for a quick walkthrough on a call.</p><button type="button" class="btn line" onClick=${() => start('sample')}>Start with samples</button></section></div>
    <div><h2 style="font-size:19px;font-weight:700;margin-bottom:12px">Three interviews to show</h2><div class="shows"><section><b class="tag good">Green</b><p>Answer a question or two. Leave the window once, for 10 seconds or less. End the interview.</p><p class="muted">The score is released at once.</p></section><section><b class="tag warn">Amber</b><p>Leave the window twice, or once for more than 10 seconds. Then end the interview.</p><p class="muted">Mio asks about two answers again. If they match, the score is released. No person is needed.</p></section><section><b class="tag bad">Red</b><p>Leave the window three times.</p><p class="muted">The score is held and the <a href="#reviewer">Trumio reviewer</a> confirms it. The <a href="#client">client’s</a> policy is applied, and they can overturn it.</p></section></div>
      <p style="margin-top:14px">Interviews under 10 minutes get no score, so press “Skip 10 minutes” in the dark Demo controls before you end a Green or Amber one. The same button can trigger any event for you, grouped by lane.</p>${going && html`<p style="margin-top:14px"><a href="#learner">Continue where you left off</a></p>`}</div>
    <div><h2 style="font-size:19px;font-weight:700;margin-bottom:12px">What puts an interview in each lane</h2><div class="shows">${[['green', 'good', 'Green', 'Score released at once.'], ['amber', 'warn', 'Amber', 'Unclear. Mio asks a short follow-up.'], ['red', 'bad', 'Red', 'Score on hold. A person must look. It does not mean guilty.']].map(([k, c, t, d]) => html`<section key=${k}><b class=${'tag ' + c}>${t}</b><p class="muted">${d}</p><ul class="rules">${RULES[k].map(r => html`<li key=${r}>${r}</li>`)}</ul></section>`)}</div>
      <p class="s muted" style="margin-top:14px">With your own camera, the demo notices window exits, a dark camera, a second person, a missing face and stopped screen sharing. Voices, phones, reading, help from others and a change of person are shown with the Demo controls only.</p></div>
    <p class="private"><b>Nothing is recorded or sent.</b> Camera, microphone and screen stay in this browser. A still picture is kept in this browser for each marked moment, so the reviewer page can show it. “Start over” deletes them.</p></main>`;
};
const App = () => {
  const [h, set] = useState(location.hash.slice(1));
  useEffect(() => { const f = () => { set(location.hash.slice(1)); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return h === 'interview' ? html`<${Interview} />` : h === 'learner' ? html`<${Learner} />` : h === 'reviewer' || h === 'client' ? html`<${Desk} key=${h} role=${h} />` : html`<${Home} />`;
};
const root = document.getElementById('app'); root.textContent = ''; render(html`<${App} />`, root);
