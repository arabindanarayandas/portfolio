// The AI reviewer sorts every finished interview into one of three lanes. All limits are here, so they are easy to change.
export const LIMITS = { longExit: 30, secondStays: 10, darkTimes: 2, spotCheck: 20 /* one in 20 */, followQuestions: 2 };
// Looking away, or a face out of view, never holds a score by itself.
export function sort(events) {
  const of = t => events.filter(e => e.type === t), exits = of('exit'), second = of('second'), dark = of('dark'), long = exits.find(e => (e.secs || 0) >= LIMITS.longExit), n = x => x + (x === 1 ? ' second' : ' seconds');
  const ai = exits.find(e => e.ai), stay = second.find(e => (e.secs || 0) >= LIMITS.secondStays);
  if (ai) return { lane: 'red', why: 'An AI chat was open on the screen while the learner was away from the interview.' };
  if (stay) return { lane: 'red', why: `A second person stayed in view for ${n(stay.secs)}.` };
  if (exits.length >= 3) return { lane: 'red', why: 'The learner left the interview window three times.' };
  if (exits.length === 2) return { lane: 'amber', why: 'The learner left the interview window twice.' };
  if (long) return { lane: 'amber', why: long.closed ? 'The learner closed the interview window.' : `The learner left the interview window for ${n(long.secs)}.` };
  if (second.length) return { lane: 'amber', why: 'Someone was briefly in view.' };
  if (of('screen').length) return { lane: 'amber', why: 'Screen sharing stopped during the interview.' };
  if (dark.length >= LIMITS.darkTimes) return { lane: 'amber', why: `The camera went dark ${dark.length} times.` };
  return { lane: 'green', why: events.length ? 'Only a small mark. It stays on the record.' : 'Nothing was marked.' };
}
