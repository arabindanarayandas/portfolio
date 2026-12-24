// Dummy people, questions and past interviews. Nobody here is real.
export const NAME = 'Priya Nair', FIRST = 'Priya', SESSION = 'MIO-4821', MODULE = 'Java OOP Design Conversation';
export const MIN_SECONDS = 600, MAX_EXITS = 3;
export const QUESTIONS = [
  { id: 'q0', q: 'Picture an online store. Which classes would you create for an order and the items inside it?', a: 'I would keep Order and OrderItem separate. Order holds a list of items and works out the total.' },
  { id: 'q1', q: 'You said Order works out the total. Why there, and not in the class that calls it?', a: 'Because Order already has the items. If every caller adds them up, the rule ends up in many places.' },
  { id: 'q2', q: 'When would you choose an interface over an abstract class?', a: 'When different classes share a promise but no code. Payment by card and by UPI, for example.' },
  { id: 'q3', q: 'What would break in your design if one order could ship to two addresses?', a: 'The address sits on Order today, so that breaks. I would add a Shipment that holds items and one address.' },
  { id: 'q4', q: 'How would you add a discount rule without changing Order?', a: 'I would pass in a DiscountRule. Order asks it for the amount and does not know how it is worked out.' },
  { id: 'q5', q: 'How would you test the total without a real database?', a: 'I do not know the best way. I would start by building an Order in memory and checking the number.' },
  { id: 'q6', q: 'Which fields would you keep private in Order, and why?', a: 'The list of items. Otherwise anyone can change it and the total would be wrong.' }];
export const QUIZ = [
  { t: 'You open another tab for five seconds. What happens?', o: ['Nothing, it was short', 'It is marked and reviewed'], ok: 1, no: 'Not quite. Every exit is marked, even a short one.', yes: 'Correct. Every exit is marked, however short.' },
  { t: 'You do not know an answer. What should you do?', o: ['Think aloud, or say I do not know', 'Quickly look it up'], ok: 0, no: 'Not quite. Looking it up is outside help. Saying you do not know is fine.', yes: 'Correct. An honest gap is fine.' }];
export const MARKED = ['Opening another tab, app or window', 'Another person in view, or helping you', 'A camera that is dark, covered or turned away', 'A phone, notes or a second screen', 'Eyes away from the screen for a long time'];
export const FINE = ['Pausing to think', 'Asking Mio to repeat a question', 'Saying “I do not know”', 'A dropped connection. You can rejoin.'];
export const CASES = [
  { id: 'meera', name: 'Meera Iyer', module: 'Enterprise Java Request Flow Interview', attempt: 1, s: 2710, status: 'sent', level: 'High', note: 'From 15:20 to 15:58 a second person is beside the learner and speaks towards the laptop. The learner is alone for the rest of the interview.', events: [{ s: 920, what: 'A second person is beside the learner.', cam: 'second' }, { s: 958, what: 'The second person moves out of view.', cam: 'good' }] },
  { id: 'rohan', name: 'Rohan Das', module: 'Java Feature Triage Interview', attempt: 1, s: 1985, status: 'waiting', level: '', note: '', events: [{ s: 610, what: 'Camera went dark. The interview paused for 48 seconds.', cam: 'black' }, { s: 1322, what: 'Eyes away from the screen for 40 seconds.', cam: 'away' }] },
  { id: 'karan', name: 'Karan Mehta', module: 'Java Fundamentals Verbal Debugging Interview', attempt: 1, s: 1630, status: 'void', level: 'High', note: 'The learner left the window twice. The screen recording shows an AI chat about the question open in another tab.', events: [{ s: 415, what: 'Left the interview window for 52 seconds.', cam: 'exit' }, { s: 988, what: 'Left the interview window for 40 seconds.', cam: 'exit' }] }];
export const LEVELS = ['High', 'Medium', 'Medium, not conclusive', 'Low', 'Not verifiable'];
export const FRESH = { screen: 'watch', seen: false, log: [], ck: {}, quiz: {}, sign: '', agreed: false, attempt: 1, out: '' };
export const clock = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
export const now = () => new Date().toTimeString().slice(0, 8);
export const secs = n => n + (n === 1 ? ' second' : ' seconds');
