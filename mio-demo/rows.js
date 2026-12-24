// 250 dummy interviews, so the reviewer page shows what a cohort of this size feels like. Nobody here is real.
import { read, write } from './store.js?v=10';
import { useStore } from './ui.js?v=10';
import { LIMITS } from './lanes.js?v=10';
import { QUESTIONS, FOLLOW } from './data.js?v=10';
const M = ['Java Fundamentals Verbal Debugging Interview', 'Java OOP Design Conversation', 'Java Feature Triage Interview', 'Enterprise Java Request Flow Interview'];
const pair = (id, w) => { const q = QUESTIONS.find(x => x.id === id); return { q: FOLLOW[id].q, first: q.a, second: w ? FOLLOW[id].w : FOLLOW[id].a }; };
const exit = (s, secs, o) => ({ type: 'exit', s, secs, what: `Left the interview window for ${secs} seconds.`, cam: 'exit', ...o });
const NAMED = [
  { id: 'rohan', name: 'Rohan Das', module: M[2], s: 1985, status: 'waiting', why: 'The follow-up answers did not match the interview.', events: [exit(610, 48)], pairs: [pair('q2', 1), pair('q4', 1)] },
  { id: 'kabir', name: 'Kabir Anand', module: M[1], s: 1412, status: 'waiting', why: 'The learner left the interview window three times.', events: [exit(301, 22), exit(844, 19), { type: 'exit', s: 1412, what: 'Left a third time. The interview ended.', cam: 'exit' }] },
  { id: 'tanvi', name: 'Tanvi Bose', module: M[3], s: 2204, status: 'waiting', why: 'An AI chat was open on the screen while the learner was away from the interview.', events: [exit(1628, 35, { cam: 'ai', ai: 1 })] },
  { id: 'meera', name: 'Meera Iyer', module: M[3], s: 2710, status: 'void', by: 'policy', why: 'A second person stayed in view for 38 seconds.', level: 'High', note: 'From 15:20 to 15:58 a second person is beside the learner and speaks towards the laptop. The learner is alone for the rest of the interview.', events: [{ type: 'second', s: 920, what: 'A second person was in view for 38 seconds.', cam: 'second' }] },
  { id: 'karan', name: 'Karan Mehta', module: M[0], s: 1630, status: 'void', by: 'policy', why: 'An AI chat was open on the screen while the learner was away from the interview.', level: 'High', note: 'The learner left the window twice. The screen recording shows an AI chat about the question open in another tab.', events: [exit(415, 52, { cam: 'ai', ai: 1 }), exit(988, 40)] },
  { id: 'farhan', name: 'Farhan Ali', module: M[2], s: 1874, status: 'void', by: 'policy', why: 'The learner left the interview window three times.', level: 'High', note: 'All three times a notes page about the question is open on the screen.', events: [exit(233, 41), exit(702, 27), { type: 'exit', s: 1874, what: 'Left a third time. The interview ended.', cam: 'exit' }] },
  { id: 'leela', name: 'Leela Thomas', module: M[0], s: 1290, status: 'kept', why: 'The learner left the interview window three times.', level: 'Medium, not conclusive', note: 'Each time a company system update window opens over the interview.', events: [exit(120, 8), exit(655, 6), { type: 'exit', s: 1290, what: 'Left a third time. The interview ended.', cam: 'exit' }] },
  { id: 'vivek', name: 'Vivek Naidu', module: M[1], s: 2050, status: 'cleared', why: 'A second person stayed in view for 14 seconds.', level: 'Low', note: 'Someone hands over a charger and leaves. Nobody speaks about the question.', events: [{ type: 'second', s: 1320, what: 'A second person was in view for 14 seconds.', cam: 'second' }] }
].map(r => ({ lane: 'red', attempt: 1, level: '', note: '', score: '6.8', ...r }));
const F = ['Aarav', 'Ishita', 'Naveen', 'Pooja', 'Arjun', 'Kavya', 'Manish', 'Divya', 'Sneha', 'Harish', 'Imran', 'Gauri', 'Tarun', 'Zoya', 'Anjali', 'Deepak', 'Ritika', 'Suresh', 'Nikhil', 'Fatima'];
const L = ['Menon', 'Verma', 'Bose', 'Reddy', 'Pillai', 'Joshi', 'Sinha', 'Naidu', 'Kulkarni', 'Ghosh', 'Bhat', 'Chauhan', 'Saikia', 'Mathew', 'Rawat'];
let seed = 7; const rnd = n => (seed = (seed * 16807) % 2147483647) % n;
const names = F.flatMap(f => L.map(l => f + ' ' + l)).map(n => [rnd(1e6), n]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
const AMBER = [['The learner left the interview window twice.', () => [exit(200 + rnd(500), 5 + rnd(20)), exit(900 + rnd(500), 5 + rnd(20))]], ['', () => [exit(300 + rnd(900), 31 + rnd(40))]], ['Someone was briefly in view.', () => [{ type: 'second', s: 300 + rnd(900), what: `A second person was in view for ${3 + rnd(5)} seconds.`, cam: 'second' }]], ['Small marks in three interviews in a row.', () => [exit(200 + rnd(900), 6 + rnd(9))]]];
const SMALL = [() => exit(200 + rnd(1200), 3 + rnd(14)), () => ({ type: 'dark', s: 200 + rnd(1200), what: 'Camera went dark. The interview paused.', cam: 'black' }), () => ({ type: 'eyes', s: 200 + rnd(1200), what: 'Eyes away from the screen for a while.', cam: 'away' })];
const MADE = Array.from({ length: 242 }, (_, i) => {
  const o = { id: 'r' + i, name: names[i], module: M[rnd(4)], attempt: 1, s: 1260 + rnd(1300), level: '', note: '', score: (5.2 + rnd(41) / 10).toFixed(1) };
  if (i % 9 === 4) { const [why, ev] = AMBER[(i / 9 | 0) % 4], events = ev(); return { ...o, lane: 'amber', status: i > 200 ? 'follow' : 'passed', why: why || `The learner left the interview window for ${events[0].secs} seconds.`, events }; }
  const events = rnd(10) < 3 ? [SMALL[rnd(3)]()] : []; return { ...o, lane: 'green', status: 'auto', events, why: events.length ? 'Only a small mark. It stays on the record.' : 'Nothing was marked.' };
});
MADE.filter(r => r.lane === 'green').forEach((r, i) => { if (i % LIMITS.spotCheck === 7) r.spot = 'open'; });
const BASE = [...NAMED, ...MADE];
export const useRows = () => { const me = useStore('me', null), over = useStore('over', {}); return [...(me ? [me] : []), ...BASE.map(r => over[r.id] ? { ...r, ...over[r.id] } : r)]; };
export const putRow = (id, o) => id === 'me' ? write('me', { ...read('me', {}), ...o }) : write('over', { ...read('over', {}), [id]: { ...read('over', {})[id], ...o } });
