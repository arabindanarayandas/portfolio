// The AI reviewer sorts every finished interview into one of three lanes. All limits are here, so they are easy to change.
// The idea: Red is for what someone was seen or heard doing. Amber is for what is unclear. Red means a person must look, never "guilty".
export const LIMITS = { longExit: 10 /* seconds, more than this is Amber */, longFace: 30 /* seconds out of view */, darkTimes: 2, spotCheck: 20 /* one in 20 */, followQuestions: 2 };
// Marks: exit { secs, ai or msg: help was on the screen }, second { secs, helps }, voice, item { used }, reading, swap, face { secs }, eyes, screen, dark.
// Looking away never holds a score by itself.
export function sort(events) {
  const of = t => events.filter(e => e.type === t), exits = of('exit'), second = of('second'), dark = of('dark'), n = x => x + (x === 1 ? ' second' : ' seconds');
  const long = exits.find(e => e.closed || (e.secs || 0) > LIMITS.longExit), item = of('item'), face = of('face').find(e => (e.secs || 0) >= LIMITS.longFace);
  const red = why => ({ lane: 'red', why }), amber = why => ({ lane: 'amber', why });
  if (exits.some(e => e.ai)) return red('An AI chat was open on the screen while the learner was away from the interview.');
  if (exits.some(e => e.msg)) return red('Messages about the question were open on the screen while the learner was away from the interview.');
  if (second.some(e => e.helps)) return red('A second person helped with an answer.');
  if (item.some(e => e.used)) return red('The learner read answers from a phone or notes.');
  if (of('swap').length) return red('A different person took over the interview.');
  if (exits.length >= 3) return red('The learner left the interview window three times.');
  if (exits.length === 2) return amber('The learner left the interview window twice.');
  if (long) return amber(long.closed ? 'The learner closed the interview window.' : `The learner left the interview window for ${n(long.secs)}.`);
  if (second.length) return amber('Someone was in view, but did not help.');
  if (of('voice').length) return amber('Another voice was heard, but the words were unclear.');
  if (item.length) return amber('A phone or notes were in view, but not clearly used.');
  if (of('reading').length) return amber('Several signs of reading came together.');
  if (of('screen').length) return amber('Screen sharing stopped during the interview.');
  if (dark.length >= LIMITS.darkTimes) return amber(`The camera went dark ${dark.length} times.`);
  if (face) return amber(`The learner’s face was out of view for ${n(face.secs)}.`);
  return { lane: 'green', why: events.length ? 'Only a small mark. It stays on the record.' : 'Nothing was marked.' };
}
// The same rules in plain words, for the demo start page.
export const RULES = {
  green: ['Looks away, pauses, or says “I do not know”', `Leaves the window once, for ${LIMITS.longExit} seconds or less`, 'Camera goes dark once and comes back', 'Internet or microphone drops', `Face out of view for under ${LIMITS.longFace} seconds`],
  amber: [`Leaves once for more than ${LIMITS.longExit} seconds, or leaves twice`, 'Someone is in view but does not help', 'Another voice is heard, but the words are unclear', 'A phone, notes or second screen is visible, but not clearly used', 'Several signs of reading together: eyes returning to one spot, the same delay each time, scripted answers', 'Screen sharing stops, or the camera goes dark twice', `Face out of view for ${LIMITS.longFace} seconds or more`, 'Small marks in three interviews in a row'],
  red: ['An AI chat, answers or messages about the question on the screen', 'Someone gives answers, points or types', 'Reads answers from a phone or notes', 'A different person takes over', 'Leaves the window three times', 'Follow-up answers do not match, or it is not finished'] };
