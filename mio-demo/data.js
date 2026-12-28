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
// The follow-up asks about answers the learner already gave. a: a good second answer. w: one that does not match.
export const FOLLOW = {
  q0: { id: 'f0', q: 'You kept Order and OrderItem as two classes. Explain that choice again, as if I had never heard it.', a: 'An order is the whole purchase. An item is one line in it, with a product and a quantity. One order has many lines, so they need to be separate.', w: 'I think it is just the normal way. I do not remember why I said that.' },
  q1: { id: 'f1', q: 'You said Order should work out the total. What goes wrong if every screen does it instead?', a: 'Two screens can add it differently. If tax changes, I would have to fix every screen and I would miss one.', w: 'Maybe it is slower? I am not sure what I meant there.' },
  q2: { id: 'f2', q: 'You talked about an interface for payments. Give me one more example of your own.', a: 'Notifications. Email and SMS both send a message, but the code inside is completely different.', w: 'An interface is when you use the interface keyword. I cannot think of an example.' },
  q3: { id: 'f3', q: 'You added a Shipment class. What does it hold, and what stays on Order?', a: 'Shipment holds the address, the items in that parcel and the tracking number. The customer and the total stay on Order.', w: 'It holds the shipping. I would have to look at it again.' },
  q4: { id: 'f4', q: 'You passed a discount rule into Order. How would you apply two discounts at once?', a: 'I would make one rule that holds a list of rules and applies them in order. Order does not need to change.', w: 'I would add an if for the second one, I think.' },
  q5: { id: 'f5', q: 'You would test the total in memory. Which orders would you try first?', a: 'An empty order, one item, and two of the same item. Then one with a discount.', w: 'I would try some normal orders.' },
  q6: { id: 'f6', q: 'You kept the list of items private. How does other code add an item?', a: 'Through an addItem method on Order, so Order can check the quantity and keep the total right.', w: 'It could make the list public when it needs to.' } };
export const SCORE = '7.4';
export const QUIZ = [
  { t: 'You open another tab for five seconds. What happens?', o: ['Nothing, it was short', 'It is marked and reviewed'], ok: 1, no: 'Not quite. Every exit is marked, even a short one.', yes: 'Correct. Every exit is marked, however short.' },
  { t: 'You do not know an answer. What should you do?', o: ['Think aloud, or say I do not know', 'Quickly look it up'], ok: 0, no: 'Not quite. Looking it up is outside help. Saying you do not know is fine.', yes: 'Correct. An honest gap is fine.' }];
export const MARKED = ['Opening another tab, app or window', 'Another person in view or heard, or helping you', 'A camera that is dark, covered or turned away', 'A phone, notes or a second screen', 'Reading out answers', 'Eyes or face away from the screen for a long time'];
export const FINE = ['Pausing to think', 'Asking Mio to repeat a question', 'Saying “I do not know”', 'A dropped connection. You can rejoin.'];
export const LEVELS = ['High', 'Medium', 'Medium, not conclusive', 'Low', 'Not verifiable'];
export const FRESH = { screen: 'watch', seen: false, log: [], ck: {}, quiz: {}, sign: '', agreed: false, attempt: 1, out: '' };
export const clock = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
export const now = () => new Date().toTimeString().slice(0, 8);
export const secs = n => n + (n === 1 ? ' second' : ' seconds');
