// Invented example data for the pictures of the project page. Nothing in here belongs to a real person.
// It is written through the modules of the app itself, so it always has the shape the app expects today.

const DAY = 86400e3, KEEP = 0.94;
/** The pictures always show the same day, whenever they are made. */
export const NOW = Date.UTC(2026, 9, 14, 10, 20);

/** Fixed ids, so that every view can be opened by its address. */
export const ID = { board: 'exPhotosynthesis', doc: 'exRespiration', bio: 'exDeckBiology', jp: 'exDeckJapanese', hist: 'exDeckHistory' };

const DECKS = [
  [ID.bio, 'Cell biology', '#5a9e6f', [
    ['Where do the light reactions take place?', 'In the thylakoid membranes of the chloroplast'],
    ['What does the Calvin cycle produce?', 'G3P, a sugar the plant turns into glucose'],
    ['Which gas is released when water is split?', 'Oxygen'],
    ['What is the job of ATP synthase?', 'It makes ATP while protons flow through it'],
    ['Where does glycolysis happen?', 'In the cytosol'],
    ['What is osmosis?', 'Diffusion of water through a semipermeable membrane'],
    ['Name the site of protein synthesis', 'The ribosome'],
    ['What does the Golgi apparatus do?', 'It sorts, changes and ships proteins'],
    ['How many ATP does glycolysis yield, net?', 'Two per glucose'],
    ['Why are leaves green?', 'Chlorophyll reflects green light'],
    ['What are the stacks of thylakoids called?', 'Grana'],
    ['Which molecule accepts electrons at the end of the light reactions?', 'NADP⁺'],
    ['What is a stoma?', 'A pore in the leaf for gas exchange'],
    ['What is the powerhouse of the cell?', 'The mitochondrion'],
  ]],
  [ID.jp, 'Japanese basics', '#c4574f', [
    ['水', 'みず · water'], ['本', 'ほん · book'], ['学ぶ', 'まなぶ · to learn'], ['今日', 'きょう · today'], ['友だち', 'ともだち · friend'],
    ['食べる', 'たべる · to eat'], ['大きい', 'おおきい · big'], ['駅', 'えき · station'], ['時間', 'じかん · time'], ['新しい', 'あたらしい · new'],
    ['山', 'やま · mountain'], ['先生', 'せんせい · teacher'], ['言葉', 'ことば · word'], ['夜', 'よる · night'], ['雨', 'あめ · rain'], ['道', 'みち · way, road'],
  ]],
  [ID.hist, 'French Revolution', '#4f7cac', [
    ['When was the Bastille stormed?', '14 July 1789'],
    ['What was the Third Estate?', 'Everyone who was neither clergy nor nobility'],
    ['What did the Tennis Court Oath promise?', 'Not to part until France had a constitution'],
    ['Which document was adopted in August 1789?', 'The Declaration of the Rights of Man and of the Citizen'],
    ['Who led the Committee of Public Safety?', 'Maximilien Robespierre'],
    ['How did the Directory end?', 'With the coup of 18 Brumaire in 1799'],
    ['Why did the Estates-General meet?', 'The crown was close to bankruptcy'],
    ['What changed for the king in 1792?', 'The monarchy was abolished'],
  ]],
];

// The board: [id, text, x, y, width]. Written so that it reads from left to right.
const NOTES = [
  ['root', '**Photosynthesis**', 0, 168, 190],
  ['light', 'Light reactions: in the thylakoids', 300, 48, 270], ['water', 'Water is split, O₂ is released', 640, 0, 260], ['atp', 'ATP and NADPH store energy', 640, 92, 260],
  ['calvin', 'Calvin cycle: in the stroma', 300, 308, 270], ['co2', 'CO₂ is fixed by RuBisCO', 640, 262, 260], ['sugar', 'Sugar is built from G3P', 640, 354, 260],
];
const LINKS = [['root', 'light'], ['root', 'calvin'], ['light', 'water'], ['light', 'atp'], ['calvin', 'co2'], ['calvin', 'sugar'], ['atp', 'calvin']];

const RESPIRATION = [
  ['heading', 'The idea in one sentence'], ['text', 'Cells burn glucose step by step and keep part of the energy as **ATP**. It is the counterpart of [[Photosynthesis]].'],
  ['heading', 'Three stages'],
  ['text', '**Glycolysis** in the cytosol', ['Glucose becomes two pyruvate', 'Net gain: 2 ATP and 2 NADH']],
  ['text', '**Citric acid cycle** in the matrix', ['Releases CO₂', 'Loads NADH and FADH₂ with electrons']],
  ['text', '**Oxidative phosphorylation** at the inner membrane', ['Protons flow back through {{ATP synthase}}', 'Oxygen takes the electrons and becomes water']],
  ['heading', 'For the exam'], ['todo', 'Compare both processes in a table'], ['todo', 'Draw a mitochondrion from memory'],
];

// Every Mini is chosen by hand, nothing is drawn by chance.
const MINIS = [
  { seed: 40001, rank: 1, points: 260, design: { name: 'Mochi', body: 'cat', world: 'studierstube', skin: 'tabby', face: 'glasses', neck: 'bowtie', color: '#e8a04e', accent: '#4f8fb8', eye: 4, mouth: 5 } },
  { seed: 40002, rank: 2, points: 210, design: { name: 'Fern', body: 'cap', world: 'wald', skin: 'spots', face: 'blush', feet: 'feet', color: '#d9694f', accent: '#fff0d0', eye: 0, mouth: 0 } },
  { seed: 40003, rank: 1, points: 230, design: { name: 'Pip', body: 'penguin', world: 'winter', neck: 'scarf', top: 'nightcap', color: '#5a78b8', accent: '#ffcf6e', eye: 4, mouth: 6 } },
  { seed: 40004, rank: 3, points: 320, design: { name: 'Ember', body: 'dragon', world: 'glut', neck: 'scarf', air: 'embers', color: '#d95c4a', accent: '#ffd25e', eye: 3, mouth: 1 } },
  { seed: 40005, rank: 2, points: 240, design: { name: 'Folio', body: 'book', world: 'studierstube', back: 'wings', face: 'glasses', color: '#3f7f86', accent: '#f6e3b4', eye: 0, mouth: 0 } },
  { seed: 40006, rank: 1, points: 205, design: { name: 'Drop', body: 'slime', world: 'meer', top: 'leaf', face: 'blush', color: '#6cc9a8', accent: '#e5f59a', eye: 1, mouth: 0 } },
];

/** Fills an empty data folder. `web`: base address and headers of a running server. */
export async function fill({ base, headers }) {
  // The modules expect a browser: give them the connection and the date, and nothing else.
  const real = globalThis.fetch, RealDate = Date;
  delete globalThis.BroadcastChannel;
  globalThis.fetch = (path, o = {}) => real(base + path, { ...o, headers: { ...o.headers, ...headers } });
  let clock = NOW;
  globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [clock])); } static now() { return clock; } };
  try {
    const from = (p) => import(new URL('../../public/' + p, import.meta.url).href);
    const S = await from('js/store.js'), D = await from('js/decks.js'), { schedule } = await from('js/fsrs.js');
    const { genome, firstAlbum } = await from('werkstatt/colony.js'), { fromDesign } = await from('werkstatt/entwurf.js');
    const { press } = await from('werkstatt/pattern.js'), { BRED } = await from('werkstatt/life.js');
    await S.load();
    if (S.nodes.size) throw new Error('The data folder is not empty.');
    const set = (o) => { for (const [k, v] of Object.entries(o)) S.setSetting(k, v); };
    set({ lang: 'en', seeded: true, lastSeenVersion: S.meta.version, retention: KEEP, newPerDay: 10, folderOpen: {}, minimap: false });

    // ---------- documents ----------
    let pos = 0;
    const top = (id, text, v = {}) => S.putNode(id, { parent: null, pos: ++pos, text, ...v });
    S.tx(() => {
      for (const [id, text] of [['exFolderBio', 'Biology'], ['exFolderJp', 'Japanese'], ['exFolderHist', 'History']]) top(id, text, { kind: 'folder', noCards: true });
      top(ID.board, 'Photosynthesis', { kind: 'board', folder: 'exFolderBio' });
      const lines = (doc, list) => list.forEach(([kind, text, kids = []], i) => {
        const id = `${doc}-${i}`; S.putNode(id, { parent: doc, pos: i + 1, kind, text });
        kids.forEach((k, j) => S.putNode(`${id}-${j}`, { parent: id, pos: j + 1, text: k }));
      });
      top(ID.doc, 'Cell respiration', { folder: 'exFolderBio' }); lines(ID.doc, RESPIRATION);
      top('exParticles', 'Particles は and が', { folder: 'exFolderJp' }); lines('exParticles', [['text', 'は marks the topic, が marks the subject'], ['text', '私は学生です。 I am a student.']]);
      top('exRevolution', 'Causes of the Revolution', { folder: 'exFolderHist' }); lines('exRevolution', [['text', 'Debt after the American war'], ['text', 'Bread prices in 1788']]);
      top('exPlan', 'Study plan October'); lines('exPlan', [['todo', 'Review cell biology'], ['todo', 'Hiragana: the last two rows'], ['todo', 'Essay outline']]);
      NOTES.forEach(([id, text, x, y, w], i) => {
        S.putNode('exNote-' + id, { parent: ID.board, pos: i + 1, text });
        S.putItem('exItem-' + id, { board: ID.board, type: 'note', node: 'exNote-' + id, x, y, w, h: 64, z: 10 + i });
      });
      LINKS.forEach(([a, b], i) => S.putItem('exLink-' + i, { board: ID.board, type: 'arrow', from: 'exItem-' + a, to: 'exItem-' + b, color: 'ink', size: 2, z: 30 + i }));
      const frame = { board: ID.board, type: 'frame', x: 265, w: 670, h: 205, titleSize: 'm', z: 0 };
      S.putItem('exFrame-1', { ...frame, y: -34, title: 'Catches the light', color: '#d59a2c' });
      S.putItem('exFrame-2', { ...frame, y: 228, title: 'Builds the sugar', color: '#5a9e6f' });
      S.putItem('exSticky', { board: ID.board, type: 'sticky', x: -12, y: 280, w: 200, h: 150, color: '#fff3a3', text: 'Exam on Friday!\nLearn the equation by heart.', z: 40 });
    });

    // ---------- cards with six weeks of practice ----------
    let x = 7; const rnd = () => (x = (x * 48271) % 2147483647) / 2147483647;
    const start = NOW - 42 * DAY, log = [], evening = (t) => Math.floor(t / DAY) * DAY + 17 * 3600e3;
    const off = Math.floor(NOW / DAY) - 3; // one day without practice
    for (const [id, name, colour, cards] of DECKS) {
      S.putNode(id, { parent: null, pos: ++pos, text: name, kind: 'deck', noCards: true, color: colour });
      cards.forEach(([front, back], i) => {
        const c = S.cardsOf(D.addCard(id, { type: 'f', front, back }))[0];
        if (i >= cards.length - 2) return; // some are still new
        let state = { ...c }, t = evening(start + (i * 2.6 + rnd() * 5) * DAY) + i * 60e3;
        const end = i % 5 === 1 ? NOW - 60 * 3600e3 : i % 5 === 3 ? NOW - 36 * 3600e3 : NOW - 14 * 3600e3; // some wait for today
        while (t < end) {
          if (Math.floor(t / DAY) === off) { t += DAY; continue; }
          const r = rnd(), grade = r < .1 ? 1 : r < .2 ? 2 : r < .88 ? 3 : 4;
          state = { ...state, ...schedule(state, grade, t, { retention: KEEP }) };
          log.push({ t: 'r', v: { card: c.id, ts: t, rating: grade, data: { ms: 4000 + Math.round(rnd() * 9000) } } });
          t = Math.max(state.due, t + 60e3); if (t - log.at(-1).v.ts > .5 * DAY) t = evening(t) + i * 60e3;
        }
        if (i === 0) { // practised this morning
          state = { ...state, ...schedule(state, 3, NOW - 3600e3, { retention: KEEP }) };
          log.push({ t: 'r', v: { card: c.id, ts: NOW - 3600e3, rating: 3, data: { ms: 5200 } } });
        }
        S.putCard(c.id, state);
      });
    }
    // Quiet days get a few answers more, so that the charts show a steady learner.
    const some = [...S.cards.values()].filter((c) => c.state !== 'new');
    for (let day = Math.floor(start / DAY) + 6; day < NOW / DAY - 1; day++) {
      const n = log.filter((o) => Math.floor(o.v.ts / DAY) === day).length;
      if (day !== off) for (let i = n; i < 11 + day % 5; i++) log.push({ t: 'r', v: { card: some[(day * 5 + i) % some.length].id, ts: day * DAY + 18 * 3600e3 + i * 60e3, rating: [3, 3, 4, 3, 2, 3, 3, 1, 3][(day + i * 4) % 9], data: { ms: 6100 } } });
    }
    log.sort((a, b) => a.v.ts - b.v.ts);
    set({ exams: [{ id: 'exExam', name: 'Biology midterm', date: '2026-10-30', docs: [ID.bio], studyDays: [1, 2, 3, 4, 5] }] });

    // ---------- Minis ----------
    const album = firstAlbum(); delete album.eggs;
    for (const { seed, rank, points, design } of MINIS) {
      const k = genome(seed, rank), d = fromDesign(design, seed);
      if (!d || d.notes.length) throw new Error(`The kit no longer knows a part of ${design.name}: ${d?.notes}`);
      Object.assign(k, { name: design.name, gestalt: 'mini' + BRED, genes: d.genes, farbe: d.genes.colour, akzent: d.genes.accent, temperament: 'sanft', record: { ms: points * 24e3, points, answers: points >> 1 }, born: 0, found: NOW - 30 * DAY });
      delete k.coat; press(k, album.forge.roster); album.forge.roster.push(k);
      set({ ['miniXP:' + seed]: k.record });
    }
    Object.assign(album, { individualLevels: true, processed: log.length }); album.forge.active = MINIS[0].seed;
    set({ 'inseln:v1': album });
    while (S.hasPendingChanges()) { await S.flush(); if (S.saveState.status === 'error') throw new Error(S.saveState.error); }
    const r = await globalThis.fetch('/api/ops', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ops: log }) });
    if (!r.ok) throw new Error('Could not save the reviews: ' + r.status);
  } finally { globalThis.fetch = real; globalThis.Date = RealDate; }
}
