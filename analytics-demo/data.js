// Sample data for the analytics demo. Every company, program and person here is invented.
// Only the inputs are written by hand. Every score, rank, status and sentence on screen is worked out from them below,
// so the numbers always agree with each other.

export const CLIENT = {
  name: 'Northwind Technologies',
  people: {
    admin: { name: 'Ritu Sharma', role: 'Head of L&D', email: 'ritu.sharma@northwind.example' },
    exec: { name: 'Arvind Menon', role: 'Chief Technology Officer', email: 'arvind.menon@northwind.example' }
  },
  updated: '24 Dec 2026, 12:40'
};

// Weights are illustrative for the demo.
export const W = {
  learn: { eff: 0.75, comm: 0.25 },
  eff: [
    ['scen', 'Test scenarios handled', 35, 'j'], ['tasks', 'Tasks completed', 20, 'm'], ['logic', 'Logic quality', 10, 'j'],
    ['rel', 'Reliability', 10, 'j'], ['main', 'Maintainability', 10, 'j'], ['sec', 'Security', 10, 'j'], ['pr', 'PR hygiene', 5, 'j']
  ],
  tech: { concept: 0.5, apply: 0.5 },
  comm: { clarity: 0.7, term: 0.3 },
  grade: { A: 90, B: 75, C: 60, D: 40 }
};

const M = (name, acts, diff, scen, tasks, concepts, qs, skill, tmap) => ({ name, acts, diff, scen, tasks, concepts, qs, skill, tmap });

const ORION_MODULES = [
  M('Python Fundamentals and Idioms', 12, 0.01, ['Reads a CSV file into records', 'Handles an empty file', 'Uses list comprehensions where they fit', 'Formats output to the spec', 'Skips malformed rows with a warning', 'Handles non-UTF-8 input', 'Closes files on every path', 'Keeps functions small and single-purpose', 'Raises a clear error for a missing file', 'Handles a header-only file'], 4,
    ['Data types and idioms', 'Functions and scope', 'Comprehensions', 'Errors and exceptions', 'Files and context managers', 'Standard library'],
    ['When would you use a generator instead of a list?', 'What does a context manager guarantee?', 'How do you decide what a function should return on bad input?'], 0),
  M('Object-Oriented Design and Typing', 12, -0.04, ['Models an order and its items as classes', 'Order works out its own total', 'Uses type hints on public methods', 'Keeps item list private', 'Adds a discount without changing Order', 'Supports two payment methods behind one interface', 'Rejects a negative quantity', 'Equality works for value objects', 'Has no circular imports', 'Passes the type checker cleanly', 'Handles a zero-item order', 'Serialises an order to a dictionary'], 6,
    ['Classes and responsibilities', 'Interfaces and protocols', 'Composition over inheritance', 'Type hints', 'Value objects', 'Encapsulation'],
    ['Why should the order work out its own total?', 'When would you choose a Protocol over a base class?', 'Which fields would you keep private, and why?'], 1),
  M('Data Structures, Iterators and Async', 13, -0.02, ['Groups events by user in one pass', 'Streams a large file without loading it whole', 'Removes duplicates while keeping order', 'Uses a set for membership checks', 'Fetches three URLs concurrently', 'Times out a slow request', 'Retries a failed request once', 'Cancels pending tasks on error', 'Keeps memory flat on a 1 GB input', 'Returns results in input order', 'Handles an empty event list', 'Logs each failed fetch'], 5,
    ['Lists, sets and dictionaries', 'Iterators and generators', 'Async basics', 'Concurrency and timeouts', 'Memory and performance', 'Error handling in async code'],
    ['What changes when you stream a file instead of reading it whole?', 'How would you stop one slow request from blocking the rest?', 'When is a set the wrong choice?'], 2),
  M('Testing with pytest', 12, 0.03, ['Unit tests cover the happy path', 'Uses fixtures for shared setup', 'Parametrises boundary values', 'Mocks the payment gateway', 'Tests the error message, not only the error', 'Keeps tests independent of order', 'Covers a timeout path', 'Test names describe behaviour', 'No test calls the real network', 'Coverage report above target'], 3,
    ['Test design', 'Fixtures', 'Parametrisation', 'Mocks and fakes', 'Testing errors', 'Test readability'],
    ['What makes a test brittle?', 'When would you use a fake instead of a mock?', 'How do you test that the right error is raised?'], 3),
  M('FastAPI Configuration and Dependency Injection', 13, 0.06, ['App starts with the development settings', 'App starts with the production settings', 'Settings load from environment variables', 'A shared database session is injected per request', 'A missing setting falls back to a safe default', 'Invalid port value is rejected at startup', 'A missing required setting gives a clear error', 'Environment variable overrides the .env file', 'Secrets are never logged', 'Dependencies can be overridden in tests', 'A custom settings provider plugs in without code changes', 'The provider backs off when the app defines its own'], 3,
    
    ['Dependency injection', 'Settings and environments', 'Configuration loading', 'Startup and lifespan', 'Validation and error handling', 'Testing configuration'],
    ['When would you inject a dependency instead of importing it?', 'What happens when a required setting is missing?', 'How do you swap a dependency in a test?'], 4, [1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3]),
  M('Building REST APIs', 13, 0.03, ['Lists items with pagination', 'Returns 404 for a missing item', 'Validates the request body', 'Returns 201 with a location on create', 'Rejects unknown fields', 'Handles a duplicate create', 'Supports filtering by status', 'Returns errors in one consistent shape', 'Documents every endpoint', 'Rate-limits a noisy client', 'Handles a partial update', 'Keeps response times under target'], 5,
    ['Resource design', 'Status codes', 'Validation', 'Pagination and filtering', 'Error shapes', 'API documentation'],
    ['Which status code fits a duplicate create, and why?', 'How would you paginate a list that changes while it is read?', 'What belongs in an error response?'], 5),
  M('Databases with SQLAlchemy', 13, 0.02, ['Models two related tables', 'Avoids N+1 queries on the list page', 'Uses a transaction for transfers', 'Rolls back on error', 'Adds an index for the slow query', 'Writes a migration', 'Handles a unique violation', 'Paginates in the database'], 4,
    ['Models and relationships', 'Queries and joins', 'Transactions', 'Migrations', 'Indexes', 'Sessions'], ['What is an N+1 query?', 'When must two writes share a transaction?', 'How do you add a column without downtime?'], 5),
  M('Authentication and Security', 13, 0.04, ['Hashes passwords with a slow hash', 'Issues and checks tokens', 'Expires tokens', 'Blocks access to another user\u2019s data', 'Escapes user input in queries', 'Sets secure cookie flags', 'Locks out repeated failed logins', 'Keeps secrets out of the repository'], 4,
    ['Authentication', 'Authorisation', 'Tokens', 'Injection', 'Secrets', 'Secure defaults'], ['Why use a slow hash for passwords?', 'How do you stop one user reading another\u2019s data?', 'Where should secrets live?'], 7),
  M('AI-Assisted Secure Coding', 13, 0.05, ['Reviews AI suggestions before accepting', 'Catches an insecure AI suggestion', 'Writes a prompt with constraints', 'Adds tests for AI-written code', 'Explains each accepted change', 'Rejects a hallucinated library'], 4,
    ['Prompting', 'Reviewing AI code', 'Security review', 'Testing AI code', 'Explaining changes', 'Knowing when not to use AI'], ['How do you check an AI suggestion before you keep it?', 'What would make you reject a suggestion?', 'How do you prompt for secure code?'], 6),
  M('Capstone Service', 13, 0.04, ['Service runs end to end', 'Has tests for every endpoint', 'Handles failure of a dependency', 'Ships with a README', 'Passes a security review', 'Meets the response time target'], 3,
    ['Design', 'Delivery', 'Testing', 'Security', 'Operations', 'Communication'], ['Walk me through your service design.', 'What would fail first under load?', 'What would you do with one more week?'], 5)
];

const LYRA_MODULES = [
  M('SQL Foundations', 11, 0.0, ['Filters and sorts correctly', 'Joins two tables', 'Aggregates by group', 'Handles nulls', 'Uses a window function', 'Avoids a cartesian join'], 4, ['Selects and filters', 'Joins', 'Aggregates', 'Nulls', 'Window functions', 'Query plans'], ['When does a left join return more rows than expected?', 'How do nulls behave in an average?', 'What does a window function add over group by?'], 0),
  M('Data Modelling', 11, 0.02, ['Normalises the order data', 'Designs a star schema', 'Chooses keys', 'Handles slowly changing dimensions', 'Documents the model', 'Supports the three reports'], 3, ['Normal forms', 'Star schemas', 'Keys', 'Changing dimensions', 'Grain', 'Documentation'], ['What is the grain of a fact table?', 'When would you denormalise?', 'How do you track a changing address?'], 1),
  M('Python for Data', 11, -0.02, ['Loads data with pandas', 'Cleans missing values', 'Reshapes wide to long', 'Merges two sources', 'Writes Parquet output', 'Stays within memory'], 4, ['pandas basics', 'Cleaning', 'Reshaping', 'Merging', 'File formats', 'Performance'], ['How do you choose how to fill missing values?', 'Why Parquet over CSV?', 'How do you merge without losing rows?'], 2),
  M('Pipelines with Airflow', 11, 0.04, ['Schedules a daily pipeline', 'Retries a failed task', 'Passes data between tasks', 'Backfills a week', 'Alerts on failure', 'Keeps tasks idempotent'], 3, ['Scheduling', 'Retries', 'Dependencies', 'Backfills', 'Alerting', 'Idempotency'], ['What makes a task idempotent?', 'How would you backfill safely?', 'When should a task not retry?'], 3),
  M('Spark Basics', 11, 0.05, ['Reads a large dataset', 'Filters before joining', 'Avoids a shuffle where possible', 'Caches a reused frame', 'Writes partitioned output', 'Handles skewed keys'], 3, ['DataFrames', 'Transformations', 'Shuffles', 'Caching', 'Partitioning', 'Skew'], ['What causes a shuffle?', 'When is caching a mistake?', 'How do you spot skew?'], 4),
  M('Data Quality and Testing', 11, 0.02, ['Checks row counts', 'Checks for duplicates', 'Validates the schema', 'Fails the run on bad data', 'Reports what failed', 'Tests the transform logic'], 3, ['Quality checks', 'Schemas', 'Duplicates', 'Failing safely', 'Reporting', 'Unit tests'], ['Which checks would you run on every load?', 'When should bad data stop a pipeline?', 'How do you test a transform?'], 5),
  M('Cloud Warehousing', 11, 0.03, ['Loads data into the warehouse', 'Partitions a large table', 'Controls cost on a big query', 'Grants least access', 'Schedules a refresh', 'Monitors load times'], 3, ['Loading', 'Partitioning', 'Cost', 'Access', 'Scheduling', 'Monitoring'], ['How do you keep query costs down?', 'Who should see raw tables?', 'What do you monitor after go-live?'], 6),
  M('Capstone Pipeline', 11, 0.03, ['Runs end to end', 'Has quality checks', 'Recovers from a failure', 'Ships with docs', 'Meets the freshness target', 'Is cost-aware'], 3, ['Design', 'Delivery', 'Quality', 'Operations', 'Cost', 'Communication'], ['Walk me through your pipeline.', 'What breaks first?', 'What would you change with more time?'], 7)
];

// a: build ability, c: explaining ability, done: finished modules, wip: % done of each next module, idle: days since last active, lean: how often they keep AI code unedited
const L = (id, name, role, years, a, c, done, wip, idle, lean, extra = {}) => ({ id, name, role, years, a, c, done, wip, idle, lean, ...extra });

export const PROGRAMS = [
  {
    id: 'orion', cohort: 'Cohort Orion', program: 'Python Backend & AI-Assisted Secure Coding', status: 'active',
    week: 7, weeks: 9, start: '5 Nov 2026', end: '4 Feb 2027', plan: 60, role: 'Backend engineer (Python)',
    skills: ['Core Python', 'Object-oriented design', 'Data structures and async', 'Testing', 'API configuration', 'REST APIs', 'AI-assisted coding', 'Secure coding'],
    modules: ORION_MODULES,
    learners: [
      L('farhan', 'Farhan Qureshi', 'Backend engineer', 5, 0.805, 0.63, 6, [80, 60, 57, 43], 0, 0.72),
      L('lavanya', 'Lavanya Pillai', 'Backend engineer', 4, 0.775, 0.64, 5, [93, 75, 73, 71, 71], 0, 0.88, { focus: true, aiShare: [75, 86, 94.8, 93.8, 100, 88.6] }),
      L('nikhil', 'Nikhil Bansal', 'Software engineer', 3, 0.745, 0.72, 5, [85, 50, 45, 29, 29], 1, 0.66),
      L('aditi', 'Aditi Bhatt', 'Software engineer', 3, 0.725, 0.66, 5, [70, 42, 18, 0, 14], 0, 0.7),
      L('sneha', 'Sneha Kapoor', 'Full-stack engineer', 4, 0.695, 0.76, 5, [64, 33, 9, 0, 0], 2, 0.62),
      L('tarun', 'Tarun Gill', 'Backend engineer', 6, 0.735, 0.59, 5, [60, 25, 9, 0, 0], 0, 0.74),
      L('rhea', 'Rhea D\u2019Souza', 'Software engineer', 2, 0.635, 0.56, 5, [50, 17, 0, 0, 0], 0, 0.9, { aiShare: [82, 88, 96, 100, 100, 100] }),
      L('siddharth', 'Siddharth Rao', 'QA engineer', 5, 0.595, 0.61, 5, [45, 8, 0, 0, 0], 1, 0.68, { interrupted: 6 }),
      L('zoya', 'Zoya Mirza', 'Support engineer', 4, 0.615, 0.52, 4, [80, 0, 0, 0, 0, 0], 5, 0.7),
      L('harsh', 'Harsh Vora', 'Graduate engineer', 1, 0.6, 0.6, 0, [82, 0, 0, 0, 0, 0, 0, 0, 0, 0], 0, 0.7)
    ]
  },
  {
    id: 'lyra', cohort: 'Cohort Lyra', program: 'Data Engineering Foundations', status: 'done',
    week: 8, weeks: 8, start: '15 Sep 2026', end: '21 Nov 2026', plan: 100, role: 'Data engineer',
    skills: ['SQL', 'Data modelling', 'Python for data', 'Pipelines', 'Spark', 'Data quality', 'Cloud warehousing', 'Delivery'],
    modules: LYRA_MODULES,
    learners: [
      L('kabir', 'Kabir Sethi', 'Data analyst', 4, 0.78, 0.7, 8, [], 30, 0.66),
      L('mitali', 'Mitali Ghosh', 'BI developer', 5, 0.77, 0.74, 8, [], 30, 0.6),
      L('ishaan', 'Ishaan Malhotra', 'Software engineer', 3, 0.72, 0.66, 8, [], 31, 0.7),
      L('tanvi', 'Tanvi Deshpande', 'Data analyst', 2, 0.7, 0.68, 8, [], 30, 0.72),
      L('vivek', 'Vivek Nair', 'ETL developer', 6, 0.69, 0.62, 8, [], 32, 0.7),
      L('pallavi', 'Pallavi Singh', 'Software engineer', 3, 0.67, 0.66, 8, [], 30, 0.68),
      L('rohit', 'Rohit Saxena', 'Data analyst', 2, 0.65, 0.63, 8, [], 31, 0.74),
      L('gaurav', 'Gaurav Bhalla', 'Support engineer', 4, 0.56, 0.55, 8, [], 33, 0.86)
    ]
  }
];

// Hand-set details for the learner the walkthrough follows, so the story is specific.
const FOCUS_M5 = {
  scenOk: [1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 0], tasksDone: 2, logic: 64, rel: 'D', main: 'B', sec: 'A', pr: 67,
  clarity: 71, term: 68, concept: 66, apply: 70, commits: 2, prompts: 9, promptQ: 3.4, minutes: 580, interrupted: 29,
  why: {
    4: 'No default settings file is defined, so the app fails to start.',
    6: 'A missing value passes through and fails later, at runtime.',
    10: 'Task 3 was not finished, so this case is not met.', 11: 'Task 3 was not finished, so this case is not met.'
  },
  answers: [
    ['Dependency injection', 'When would you inject a dependency instead of importing it?', 'well', 'Gave two reasons, easier testing and swapping implementations, with an example from her own task.'],
    ['Settings and environments', 'How do settings differ between development and production in your app?', 'partial', 'Explained the two settings files, but not which one wins when both define a value.'],
    ['Configuration loading', 'What happens when a required setting is missing?', 'missed', 'Said the app would use a default. In her code it fails later, at runtime. This matches the unhandled test scenario.']
  ]
};

// ---------- working it out ----------
const hash = s => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
const rng = seed => { let t = hash(seed); return () => { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; };
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
export const r1 = x => Math.round(x * 10) / 10;
const toGrade = s => (s >= 84 ? 'A' : s >= 71 ? 'B' : s >= 57 ? 'C' : 'D');
export const mean = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
export const median = xs => { if (!xs.length) return 0; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// effectiveness is the sum of each signal's points, each rounded to one decimal as shown on screen
const effOf = sig => W.eff.reduce((t, [k, , w]) => t + Math.round(w * sig[k] / 10) / 10, 0);

function buildModule(p, l, i) {
  const mod = p.modules[i], R = rng(`${p.id}/${l.id}/${i}`), n = () => (R() - 0.5) * 2;
  const base = 100 * (l.a - mod.diff);
  const focus = l.focus && i === 4 ? FOCUS_M5 : null;
  const total = mod.scen.length;
  let scenOk;
  if (focus) scenOk = focus.scenOk;
  else {
    const k = clamp(Math.round(total * clamp((base + 4 * n()) / 100 + 0.08, 0.3, 1)), 1, total);
    scenOk = mod.scen.map((_, j) => (j < k ? 1 : 0));
    if (k < total && k > 3) { const a = Math.floor(R() * (k - 2)) + 2; scenOk[a] = 0; scenOk[k] = 1; }
  }
  const passed = scenOk.reduce((a, b) => a + b, 0);
  const tasksDone = focus ? focus.tasksDone : clamp(Math.round(mod.tasks * clamp((base + 5 * n()) / 100 + 0.05, 0.3, 1)), 1, mod.tasks);
  const g = k => focus ? focus[k] : toGrade(base + 9 * n());
  const grades = { rel: g('rel'), main: g('main'), sec: g('sec') };
  const sig = {
    scen: r1(100 * passed / total), tasks: r1(100 * tasksDone / mod.tasks), logic: focus ? focus.logic : Math.round(clamp(base + 5 * n(), 35, 98)),
    rel: W.grade[grades.rel], main: W.grade[grades.main], sec: W.grade[grades.sec], pr: focus ? focus.pr : Math.round(clamp(base + 8 * n(), 35, 98))
  };
  const eff = r1(effOf(sig));
  const clarity = focus ? focus.clarity : Math.round(clamp(100 * l.c + 4 * n(), 35, 97));
  const term = focus ? focus.term : Math.round(clamp(100 * l.c - 3 + 5 * n(), 35, 97));
  const comm = r1(W.comm.clarity * clarity + W.comm.term * term);
  const concept = focus ? focus.concept : Math.round(clamp(base - 8 + 5 * n(), 30, 97));
  const apply = focus ? focus.apply : Math.round(clamp(base - 4 + 5 * n(), 30, 97));
  const tech = r1(W.tech.concept * concept + W.tech.apply * apply);
  const ivAll = r1((tech + comm) / 2);
  const learn = r1(W.learn.eff * eff + W.learn.comm * comm);
  // interview: 28 scored questions across six concepts
  const per = [6, 6, 5, 5, 3, 3], nq = 28;
  const well = Math.round(nq * clamp((tech - 48) / 48, 0.05, 0.8)), missed = Math.round(nq * clamp((66 - tech) / 70, 0.03, 0.4)), partial = nq - well - missed;
  const order = mod.concepts.map((c, j) => [c, R() + (focus && c === 'Settings and environments' ? 5 : 0)]).sort((x, y) => x[1] - y[1]).map(x => x[0]);
  const conc = mod.concepts.map((c, j) => ({ name: c, n: per[j], well: 0, partial: 0, missed: 0 }));
  const byName = Object.fromEntries(conc.map(c => [c.name, c]));
  // best concepts get the well answers, weakest get the misses
  let w = well, m = missed;
  for (const c of order) { const k = byName[c]; const t = Math.min(k.n, w); k.well = t; w -= t; }
  for (const c of [...order].reverse()) { const k = byName[c]; const t = Math.min(k.n - k.well, m); k.missed = t; m -= t; }
  conc.forEach(k => { k.partial = k.n - k.well - k.missed; });
  if (focus) { // her M5: bean-scope style weakness sits in settings
    const set = (name, a, b, c) => Object.assign(byName[name], { well: a, partial: b, missed: c });
    set('Dependency injection', 3, 3, 0); set('Settings and environments', 1, 4, 1); set('Configuration loading', 2, 2, 1);
    set('Startup and lifespan', 1, 3, 1); set('Validation and error handling', 1, 2, 0); set('Testing configuration', 2, 1, 0);
  }
  const ai = l.aiShare && l.aiShare[i] != null ? l.aiShare[i] : r1(clamp(100 * l.lean + 10 * n(), 40, 100));
  const suggestions = 10 + Math.floor(R() * 8);
  return {
    i, n: i + 1, name: mod.name, done: true, pct: 100, scenOk, passed, total, tasksDone, tasks: mod.tasks, grades, sig, eff, clarity, term, comm, concept, apply, tech, ivAll, learn, conc,
    ai, suggestions, kept: Math.round(suggestions * ai / 100), prompts: focus ? focus.prompts : 6 + Math.floor(R() * 6),
    promptQ: focus ? focus.promptQ : r1(clamp(2.2 + 2.4 * l.a + n() * 0.4, 1.5, 4.8)), commits: focus ? focus.commits : 2 + Math.floor(R() * 3),
    minutes: focus ? focus.minutes : 380 + Math.floor(R() * 260), interrupted: focus ? focus.interrupted : (l.interrupted === i + 1 ? 22 : 0),
    why: focus ? focus.why : {}, answers: focus ? focus.answers : null,
    quiz: Math.round(clamp(10 * (l.a + 0.1 * n()), 4, 10))
  };
}

function wipModule(p, l, i, pct) {
  const mod = p.modules[i];
  const r = { i, n: i + 1, name: mod.name, done: false, pct };
  // the coding task can be finished before the module is
  if (l.aiShare && l.aiShare[i] != null) r.ai = l.aiShare[i];
  return r;
}

function buildLearner(p, l) {
  const mods = p.modules.map((_, i) => (i < l.done ? buildModule(p, l, i) : wipModule(p, l, i, l.wip[i - l.done] || 0)));
  const fin = mods.filter(m => m.done);
  const acts = mods.reduce((t, m) => t + Math.round(p.modules[m.i].acts * m.pct / 100), 0);
  const total = p.modules.reduce((t, m) => t + m.acts, 0);
  const learn = fin.length ? r1(mean(fin.map(m => m.learn))) : null;
  const ais = mods.filter(m => m.ai != null).map(m => m.ai);
  const last3 = ais.slice(-3);
  const aiLast3 = last3.length === 3 ? r1(mean(last3)) : null;
  const R = rng(`${p.id}/${l.id}/h`);
  return {
    ...l, cohortId: p.id, mods, fin, acts, totalActs: total, progress: Math.round(100 * acts / total), learn,
    eff: fin.length ? r1(mean(fin.map(m => m.eff))) : null, comm: fin.length ? r1(mean(fin.map(m => m.comm))) : null,
    tech: fin.length ? r1(mean(fin.map(m => m.tech))) : null, ais, aiLast3,
    hours: Math.round(fin.reduce((t, m) => t + m.minutes, 0) / 60 + mods.filter(m => !m.done).reduce((t, m) => t + m.pct / 100 * 6, 0)),
    lastSeen: l.idle === 0 ? 'Today, ' + ['09:40', '11:20', '14:05', '16:30'][Math.floor(R() * 4)] : l.idle === 1 ? 'Yesterday' : l.idle + ' days ago'
  };
}

function status(p, x) {
  if (p.status === 'done') return { k: 'done', label: 'Completed', tone: 'info' };
  if (x.fin.length === 0 && p.week >= 4) return { k: 'behind', label: 'Behind', tone: 'bad', why: `No module finished after ${p.week - 1} weeks`, short: 'No module finished yet', since: '3 weeks', todo: 'Call with their manager this week' };
  if (x.idle >= 5) return { k: 'behind', label: 'Behind', tone: 'bad', why: `No activity for ${x.idle} days; behind the module plan`, short: `Inactive ${x.idle} days`, since: `${x.idle} days`, todo: 'Nudge, then check their workload' };
  if (x.aiLast3 != null && x.aiLast3 >= 97) return { k: 'watch', label: 'Watch', tone: 'warn', why: `Kept ${Math.round(x.aiLast3)}% of AI-written code unedited on the last 3 coding tasks`, short: `${Math.round(x.aiLast3)}% AI code kept`, since: '2 weeks', todo: 'Ask them to explain their latest code' };
  return { k: 'ok', label: 'On track', tone: 'good' };
}

export const band = x => (x.learn >= 72 ? 'Transformed' : x.learn >= 62 ? 'Progressed' : 'Incomplete');

export const COHORTS = PROGRAMS.map(p => {
  const people = p.learners.map(l => buildLearner(p, l));
  people.forEach(x => { x.status = status(p, x); });
  const ranked = people.filter(x => x.learn != null).sort((a, b) => b.learn - a.learn);
  ranked.forEach((x, j) => { x.rank = j + 1; });
  people.forEach(x => { x.of = ranked.length; if (p.status === 'done') x.band = band(x); });
  const modAvg = p.modules.map((_, i) => { const v = people.map(x => x.mods[i]).filter(m => m.done).map(m => m.learn); return { n: v.length, avg: v.length ? r1(mean(v)) : null, min: v.length ? Math.min(...v) : null, max: v.length ? Math.max(...v) : null }; });
  return { ...p, people, ranked, modAvg, progress: Math.round(mean(people.map(x => x.progress))), learnMedian: r1(median(ranked.map(x => x.learn))), learnAvg: r1(mean(ranked.map(x => x.learn))) };
});

export const cohort = id => COHORTS.find(c => c.id === id);
export const person = (cid, pid) => { const c = cohort(cid); return c && c.people.find(x => x.id === pid); };
export const FOCUS = COHORTS[0].people.find(x => x.focus);

// what each number means, for the i buttons and the scoring page
export const TERMS = {
  learn: ['Learnability', 'j', 'How well someone learns new skills, 0 to 100.', `Per finished module: ${W.learn.eff * 100}% effectiveness + ${W.learn.comm * 100}% communication. Overall: the average of finished modules.`, 'Not a test score, and not comparable across different programs.'],
  eff: ['Effectiveness', 'j', 'What they can build.', 'A weighted mix of seven code signals: ' + W.eff.map(([, t, w]) => `${t.toLowerCase()} ${w}%`).join(', ') + '.', 'Not the interview technical score; that is a separate lens.'],
  comm: ['Communication', 'j', 'How clearly they explain their work.', `The module interview's communication score: ${W.comm.clarity * 100}% clarity + ${W.comm.term * 100}% use of the right terms.`, 'Not English fluency. It rates how clearly they explain.'],
  progress: ['Progress', 'm', 'How much of the program is done.', 'Finished activities divided by all activities in the program.', 'Not quality. A fast learner and a careful one can show the same progress.'],
  iv: ['Interview overall', 'j', 'One number for a module interview.', `Average of technical (${W.tech.concept * 100}% conceptual depth + ${W.tech.apply * 100}% application) and communication.`, 'Wrap-up and reconnect questions are not scored.'],
  ai: ['AI code kept unedited', 'm', 'How often AI-written code was kept exactly as suggested.', 'Suggestions kept without edits divided by all suggestions kept, per coding task.', 'Not bad by itself. Above 90% on several tasks is a prompt for a conversation.'],
  grades: ['Code quality grades', 'j', 'Reliability, maintainability and security, A to D.', 'Graded per coding task, each with the reason in plain words.', 'Never averaged away: the worst grade always shows.'],
  status: ['Status', 'm', 'Whether someone needs attention now.', 'Behind: inactive 5+ days, or no module finished by week 4. Watch: kept 97%+ of AI code unedited on the last 3 tasks. Otherwise on track.', 'Not a judgement of ability.']
};

export const GRADE_WHY = {
  rel: { A: 'Failure paths are handled and tested.', B: 'Most failure paths are handled; one edge case is not.', C: 'Several failure paths have no handling.', D: 'Key failure paths have no handling at all.' },
  main: { A: 'Clear structure and naming; easy to change.', B: 'Clear structure; one part mixes two concerns.', C: 'Hard to follow in places; long functions.', D: 'Tangled code that would be risky to change.' },
  sec: { A: 'No secrets in code or logs; input is validated.', B: 'Safe overall; one input is not validated.', C: 'Some user input reaches sensitive calls unchecked.', D: 'Secrets or unsafe input handling found.' }
};
