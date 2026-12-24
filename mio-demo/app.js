import { html, useEffect, useState } from './ui.js?v=8';
import { render } from './lib/preact.js?v=8';
import { read, write } from './store.js?v=8';
import { canReal, system } from './media.js?v=8';
import { startOver } from './ui.js?v=8';
import { Learner } from './learner.js?v=8';
import { Interview } from './interview.js?v=8';
import { Desk } from './desk.js?v=8';

const Home = () => {
  const real = canReal() && !system().phone, start = mode => { startOver(); write('mode', mode); location.hash = 'learner'; }, going = !!read('learner', null);
  return html`<main class="home"><img src="media/logo.png" alt="Trumio" /><div><h1>Mio interview, end to end</h1><p class="lead">An internal demo of the new interview flow: rules video, system check, signature, interview window, Trumio review and client decision. All people and data are samples.</p></div>
    <div class="modes"><section><h2>Use my camera and screen</h2><p>The checks are real. Leave the window, cover the camera or bring a second person into view, and the demo notices.</p><p class="s muted">${real ? 'Best in Chrome or Edge on a laptop with one screen.' : 'This needs Chrome or Edge on a laptop.'}</p><button type="button" class="btn" disabled=${!real} onClick=${() => start('real')}>Start with my camera</button></section>
      <section><h2>Use sample pictures</h2><p>No camera or microphone needed. Every check passes with drawn pictures, and you trigger each event yourself.</p><p class="s muted">Good for a quick walkthrough on a call.</p><button type="button" class="btn line" onClick=${() => start('sample')}>Start with samples</button></section></div>
    <div><h2 style="font-size:19px;font-weight:700;margin-bottom:12px">How to show it</h2><ol class="try"><li><span>Go through the four steps as Priya, then start the interview.</span></li><li><span>Break a rule. The dark Demo controls button can trigger any event for you.</span></li><li><span>Open the <a href="#reviewer">Trumio reviewer</a> view, choose a level, write a note and send it.</span></li><li><span>Open the <a href="#client">client</a> view and decide. The learner page changes at once.</span></li></ol>${going && html`<p style="margin-top:14px"><a href="#learner">Continue where you left off</a></p>`}</div>
    <p class="private"><b>Nothing is recorded or sent.</b> Camera, microphone and screen stay in this browser. A still picture is kept in this browser for each marked moment, so the reviewer page can show it. “Start over” deletes them.</p></main>`;
};
const App = () => {
  const [h, set] = useState(location.hash.slice(1));
  useEffect(() => { const f = () => { set(location.hash.slice(1)); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return h === 'interview' ? html`<${Interview} />` : h === 'learner' ? html`<${Learner} />` : h === 'reviewer' || h === 'client' ? html`<${Desk} key=${h} role=${h} />` : html`<${Home} />`;
};
const root = document.getElementById('app'); root.textContent = ''; render(html`<${App} />`, root);
