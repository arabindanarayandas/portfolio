// Real camera, screen, microphone and face counting. Nothing is recorded and nothing leaves the browser.
// The setup page owns the streams. The interview window borrows them from the page that opened it.
window.__media = window.__media || { cam: null, scr: null, mic: null };
export const media = () => {
  try { if (window.opener && window.opener.__media) return window.opener.__media; } catch (e) { /* opener is gone */ }
  return window.__media;
};
export const live = s => !!s && s.getTracks().some(t => t.readyState === 'live');
export const stopAll = () => { const m = window.__media; for (const k of ['cam', 'scr', 'mic']) { if (m[k]) m[k].getTracks().forEach(t => t.stop()); m[k] = null; } };
export const canReal = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && navigator.mediaDevices.getDisplayMedia);

export async function openCamera() { const m = window.__media; if (!live(m.cam)) m.cam = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 800 }, facingMode: 'user' }, audio: false }); return m.cam; }
export async function openMic() { const m = window.__media; if (!live(m.mic)) m.mic = await navigator.mediaDevices.getUserMedia({ audio: true, video: false }); return m.mic; }
export async function openScreen() {
  const s = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: 'monitor' }, audio: false, monitorTypeSurfaces: 'include', surfaceSwitching: 'exclude', selfBrowserSurface: 'exclude' });
  const kind = s.getVideoTracks()[0].getSettings().displaySurface;
  if (kind && kind !== 'monitor') { s.getTracks().forEach(t => t.stop()); throw Object.assign(new Error('surface'), { kind }); }
  media().scr = s;
  return s;
}

// How bright the picture is and how much it varies. A covered lens is dark and flat; a dim room is dark but not flat.
const tiny = document.createElement('canvas'); tiny.width = 48; tiny.height = 30;
export function isDark(video) {
  if (!video || video.readyState < 2) return false;
  const c = tiny.getContext('2d', { willReadFrequently: true }); c.drawImage(video, 0, 0, 48, 30);
  const d = c.getImageData(0, 0, 48, 30).data; let a = 0, b = 0; const n = d.length / 4;
  for (let i = 0; i < d.length; i += 4) { const y = .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2]; a += y; b += y * y; }
  const mean = a / n, sd = Math.sqrt(Math.max(0, b / n - mean * mean));
  return mean < 20 && sd < 9;
}

const shot = (src, w, h, max) => { const k = Math.min(1, max / w), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .62); };
export const camShot = v => { try { return v && v.videoWidth ? shot(v, v.videoWidth, v.videoHeight, 520) : undefined; } catch (e) { return undefined; } };
export async function screenShot(stream) {
  try {
    const t = stream && stream.getVideoTracks()[0]; if (!t || t.readyState !== 'live') return undefined;
    if (window.ImageCapture) { const b = await new ImageCapture(t).grabFrame(); const o = shot(b, b.width, b.height, 960); b.close && b.close(); return o; }
    const v = document.createElement('video'); v.muted = true; v.srcObject = stream; await v.play(); return shot(v, v.videoWidth, v.videoHeight, 960);
  } catch (e) { return undefined; }
}

let ready;
export const loadFaces = () => ready || (ready = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'lib/face-api.js'; s.onload = ok; s.onerror = no; document.head.append(s); }).then(async () => {
  const f = window.faceapi;
  try { await f.tf.setBackend('webgl'); await f.tf.ready(); } catch (e) { await f.tf.setBackend('cpu'); await f.tf.ready(); }
  await f.nets.tinyFaceDetector.loadFromUri('lib');
  return f;
}).catch(e => { ready = null; throw e; }));
// Counts faces and says where they are. It does not work out who anyone is.
export async function faces(video, score = .45, size = 320) {
  const f = await loadFaces();
  if (!video || video.readyState < 2 || !video.videoWidth) return null;
  const r = await f.detectAllFaces(video, new f.TinyFaceDetectorOptions({ inputSize: size, scoreThreshold: score }));
  const W = video.videoWidth, H = video.videoHeight;
  return r.map(d => ({ x: (d.box.x + d.box.width / 2) / W, y: (d.box.y + d.box.height / 2) / H, h: d.box.height / H, score: d.score }));
}

export function meter(stream) {
  const C = window.AudioContext || window.webkitAudioContext, ac = new C(), an = ac.createAnalyser(); an.fftSize = 1024;
  const src = ac.createMediaStreamSource(stream); src.connect(an); ac.resume && ac.resume(); const b = new Float32Array(an.fftSize);
  return { level() { an.getFloatTimeDomainData(b); let s = 0; for (const x of b) s += x * x; return Math.sqrt(s / b.length); }, stop() { try { src.disconnect(); ac.close(); } catch (e) { /* closed */ } } };
}

export async function speed() {
  const t0 = performance.now(), r = await fetch('media/rules.mp4?speed=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('net');
  const rd = r.body.getReader(); let n = 0, first = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; if (!first) first = performance.now(); n += value.length; if (performance.now() - t0 > 3000) { rd.cancel(); break; } }
  return n * 8 / 1e6 / Math.max(.05, (performance.now() - t0) / 1000);
}
export function system() {
  const u = navigator.userAgent, os = /Windows/.test(u) ? 'Windows' : /CrOS/.test(u) ? 'ChromeOS' : /Android/.test(u) ? 'Android' : /iPhone|iPad/.test(u) ? 'iOS' : /Mac/.test(u) ? 'macOS' : /Linux/.test(u) ? 'Linux' : 'Unknown system';
  const e = u.match(/Edg\/(\d+)/), c = u.match(/Chrome\/(\d+)/), f = u.match(/Firefox\/(\d+)/), s = u.match(/Version\/(\d+).*Safari/);
  return { os, phone: /Android|iPhone|iPad/.test(u), browser: e ? 'Edge ' + e[1] : c ? 'Chrome ' + c[1] : f ? 'Firefox ' + f[1] : s ? 'Safari ' + s[1] : 'This browser', chromium: !!(e || c), extended: screen.isExtended };
}
