const SAMPLE = {
  id: 'sample', sample: true, product: 'Marigold', device: 'phone',
  brief: { product: 'Marigold', device: 'phone', text: 'Customers who go on holiday are cancelling, because there’s no other way to stop a box. I want them to pause for a few weeks and have it start again by itself. It should take less than a minute, and they should always know when the next box is coming.' },
  ans: {}, own: {}, cur: 0, versions: [],
  plan: {
    title: 'Pause deliveries', goal: 'Customers going on holiday should pause their weekly box, not cancel it. It should take less than a minute, and they should always know when the next box is coming.',
    screens: [{ id: 'home', name: 'Home' }, { id: 'pick', name: 'Choose how long' }, { id: 'done', name: 'Paused' }],
    questions: [
      { id: 'late', q: 'What if their next box is already being packed?', why: 'The warehouse packs before delivery day, so some boxes can’t easily be stopped.', screen: 'pick', offline: false, options: [
        { id: 'next', label: 'Too late for that box. The pause starts with the one after.', task: 'Start the pause after any box that is already being packed', screen: '' },
        { id: 'refund', label: 'Stop it anyway and refund the money.', task: 'Stop a box that is being packed and refund it', screen: '' },
        { id: 'call', label: 'Too late in the app, but they can call to stop it.', task: 'Start the pause after the packed box, and show how to call', screen: '' }] },
      { id: 'max', q: 'How long can someone pause for?', why: 'This sets the limit on the counter in the app.', screen: 'pick', offline: false, options: [
        { id: 'w4', label: 'Up to 4 weeks', task: 'Limit a pause to 4 weeks', screen: '' }, { id: 'w8', label: 'Up to 8 weeks', task: 'Limit a pause to 8 weeks', screen: '' }, { id: 'w12', label: 'Up to 12 weeks', task: 'Limit a pause to 12 weeks', screen: '' }] },
      { id: 'net', q: 'What if the internet drops as they tap Pause?', why: 'If nobody decides this, they may think it paused when it didn’t.', screen: 'pick', offline: true, options: [
        { id: 'retry', label: 'Tell them it isn’t saved and let them try again.', task: 'Show “not saved” when offline, and let them try again', screen: 'notsaved' },
        { id: 'queue', label: 'Keep it on the phone and send it when they’re back online.', task: 'Keep the pause on the phone when offline and send it later', screen: 'done' },
        { id: 'block', label: 'Don’t let them pause until they’re online.', task: 'Turn off the Pause button when offline', screen: '' }] },
      { id: 'pay', q: 'What happens to the payment for paused weeks?', why: 'The payment system needs one clear rule.', screen: 'pick', offline: false, options: [
        { id: 'none', label: 'Don’t charge for those weeks.', task: 'Skip the weekly charge for paused weeks', screen: '' }, { id: 'credit', label: 'Charge as usual and give the money back as credit.', task: 'Charge as usual and add credit for each paused week', screen: '' }] },
      { id: 'rem', q: 'Do we remind them before boxes start again?', why: 'A surprise box after a holiday can turn into a complaint.', screen: 'done', offline: false, options: [
        { id: 'two', label: 'Yes, two days before.', task: 'Send a reminder two days before boxes start again', screen: '' }, { id: 'day', label: 'Yes, on the morning of delivery.', task: 'Send a reminder on the morning boxes start again', screen: '' }, { id: 'no', label: 'No reminder.', task: '', screen: '' }] }],
    fakes: [
      { id: 'meera', what: 'Meera and her box', really: 'Sample customer. Use real accounts.', screen: 'home' }, { id: 'save', what: 'The Pause button', really: 'It changes the screen but saves nothing.', screen: 'pick' },
      { id: 'pay', what: 'The payment message', really: 'No payment system is connected.', screen: 'pick' }, { id: 'msg', what: 'The reminder', really: 'No message is sent.', screen: 'done' }],
    tasks: [
      { id: 'home', title: 'Add “Pause deliveries” to the home screen', detail: 'Below Change items' }, { id: 'pick', title: 'Build the pause screen with a week counter', detail: 'Shows the date boxes start again' },
      { id: 'done', title: 'Build the paused screen, with a way to start again', detail: 'Shows the next box date' }, { id: 'save', title: 'Save each pause to the customer’s plan', detail: 'Start date and number of weeks' }],
    checks: ['Check that tapping Pause twice makes only one pause']
  }
};
