// Everything the demo remembers lives in this browser only. Tabs and the interview window share it.
const P = 'mio-demo:', mem = {}, subs = new Set();
export const read = (k, d) => {
  try { const v = localStorage.getItem(P + k); if (v !== null) return JSON.parse(v); if (!(k in mem)) return d; } catch (e) { /* storage is off: fall back to memory */ }
  return k in mem ? mem[k] : d;
};
export const write = (k, v) => {
  mem[k] = v;
  try { localStorage.setItem(P + k, JSON.stringify(v)); } catch (e) {
    // Storage full or off. Drop the pictures rather than lose the event.
    try { localStorage.setItem(P + k, JSON.stringify(v, (n, x) => n === 'img' ? undefined : x)); } catch (e2) { /* memory only */ }
  }
  subs.forEach(f => f(k));
};
export const patch = (k, d, o) => write(k, { ...read(k, d), ...o });
export const wipe = () => {
  for (const k of Object.keys(mem)) delete mem[k];
  try { Object.keys(localStorage).filter(k => k.startsWith(P)).forEach(k => localStorage.removeItem(k)); } catch (e) { /* nothing stored */ }
  subs.forEach(f => f('*'));
};
export const watch = f => { subs.add(f); return () => subs.delete(f); };
addEventListener('storage', e => { if (e.key === null) { subs.forEach(f => f('*')); } else if (e.key.startsWith(P)) { const k = e.key.slice(P.length); if (e.newValue === null) delete mem[k]; subs.forEach(f => f(k)); } });
