import { html, useEffect, useRef, useState } from './lib/preact.js?v=11';
import PICS from './pictures.js?v=11';
import { watch, read, write, wipe } from './store.js?v=11';
import { stopAll } from './media.js?v=11';
export { html, useEffect, useRef, useState };

export const useStore = (k, d) => { const [, go] = useState(0); useEffect(() => watch(x => { if (x === k || x === '*') go(n => n + 1); }), [k]); return read(k, d); };
export const Pic = ({ mode, img, fill }) => img ? html`<div class="pic"><img src=${img} alt="Picture from this interview" /></div>` : html`<div class="pic" dangerouslySetInnerHTML=${{ __html: fill ? (PICS[mode] || PICS.good).replace('<svg ', '<svg preserveAspectRatio="xMidYMid slice" ') : PICS[mode] || PICS.good }}></div>`;
export const Vid = ({ stream, onVideo }) => { const r = useRef(); useEffect(() => { const v = r.current; if (v.srcObject !== stream) v.srcObject = stream || null; v.play().catch(() => {}); onVideo && onVideo(v); }, [stream]); return html`<video ref=${r} muted playsinline autoplay></video>`; };
export const Tag = ({ tone, children }) => html`<div class=${'tag ' + tone}>${children}</div>`;
const P = Array.from({ length: 22 }, (_, i) => { const x = i * 54 - 560; return `M${x + 60} -10C${x + 20} 380 ${x + 420} 560 ${x + 700} 1010`; });
export const Waves = () => html`<svg class="waves" aria-hidden="true" viewBox="0 0 640 1000" preserveAspectRatio="xMidYMin slice"><g fill="none" stroke="#A9AEF6" stroke-width="0.9">${P.map(d => html`<path d=${d} />`)}</g></svg>`;
export const Mark = ({ ok }) => html`<svg aria-hidden="true" width="20" height="20" viewBox="0 0 22 22"><circle cx="11" cy="11" r="11" fill=${ok ? '#DDF2E9' : '#FBE3E4'} /><path d=${ok ? 'M6 11.5L9.6 15L16 7.8' : 'M7 7L15 15M15 7L7 15'} fill="none" stroke=${ok ? '#0A6B4B' : '#A82A32'} stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>`;

const WHO = { learner: ['priya.nair@sample.com', 'Talent', 'P'], reviewer: ['reviewer@sample.com', 'Trumio reviewer', 'T'], client: ['anita.rao@sample-client.com', 'Client program lead', 'A'] };
export const Head = ({ role }) => html`<header class="head"><img src="media/logo.png" alt="Trumio" width="133" height="32" /><div class="who"><div><b>${WHO[role][0]}</b><small>${WHO[role][1]}</small></div><i aria-hidden="true">${WHO[role][2]}</i></div></header>`;

export const startOver = () => { stopAll(); try { window.__iv && window.__iv.close(); } catch (e) { /* already closed */ } wipe(); location.hash = ''; };
// The dark controls belong to the demo, not to the product.
export const Demo = ({ role, tries = [], inWindow }) => {
  const [open, set] = useState(false);
  return html`<aside class="demo" aria-label="Demo controls">${open && html`<div class="panel">
    ${!inWindow && html`<b>View as</b><div class="g">${[['learner', 'Learner'], ['reviewer', 'Trumio reviewer'], ['client', 'Client']].map(([k, t]) => html`<a key=${k} class=${role === k ? 'on' : ''} href=${'#' + k}>${t}</a>`)}</div>`}
    ${[...new Set(tries.map(t => t[2] || 'Make this happen'))].map(g => html`<b key=${g}>${g}</b><div class="g">${tries.filter(t => (t[2] || 'Make this happen') === g).map(([t, f]) => html`<button key=${t} type="button" onClick=${() => { f(); if (inWindow) set(false); }}>${t}</button>`)}</div>`)}
    ${!inWindow && html`<div class="g"><button type="button" onClick=${startOver}>Start over</button><a href="#">Demo start page</a></div>`}
    <p>Sample people and data. Nothing is recorded or sent.</p></div>`}
    <button type="button" aria-expanded=${open} onClick=${() => set(!open)}>${open ? 'Close demo controls' : 'Demo controls'}</button></aside>`;
};
