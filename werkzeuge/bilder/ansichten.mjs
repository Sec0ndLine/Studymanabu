// What the pictures show. If the interface changes, this is the only file to adapt.
import { ID, NOW } from './daten.mjs';

/** Every selector that is needed for a click or as proof that a view is there. */
export const SEL = {
  card: '.review .fc', answer: '.review .fc-back:not([hidden])', rate: '.review .rate', board: '.toolbar',
  room: '.pz-raum .pz-zimmer', helper: '.pz-stage',
};
const MIN = 60e3;
/** The break helper in a given state, as the app stores it. */
const helper = (phase, v = {}) => ({ pauseOn: true, pauseLearn: 15, pauseBreak: 5, pauseState: { lern: 15, pause: 5, hart: false, not: '', runde: 0, phase, gelernt: 15 * MIN, ziel: 15 * MIN, versuche: 0, pausenEnde: 0, dauer: 0, takt: NOW, eingabe: NOW, ...v } });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// name: file name. open: address. expect: selector or { text } that must be visible. alt: what one sees, as a help for the text in the README.
export const STILLS = [
  { name: 'home', alt: 'Home page', open: '#/home', expect: [{ text: 'Cell biology' }, { text: 'Photosynthesis' }] },
  { name: 'canvas', alt: 'Canvas', open: `#/board/${ID.board}`, expect: [SEL.board, { text: 'Calvin cycle' }], settings: () => ({ ['cam:' + ID.board]: { x: -92, y: -150, z: 1.02 } }) },
  { name: 'review', alt: 'Card with its answer', open: `#/review/${ID.bio}`, expect: [SEL.answer, SEL.rate], before: async (page) => { await page.locator(SEL.card).waitFor(); await page.keyboard.press('Space'); } },
  { name: 'document', alt: 'Outline editor', open: `#/doc/${ID.doc}`, expect: [{ text: 'Three stages' }] },
  { name: 'statistics', alt: 'Statistics', open: '#/cards/stats', expect: ['svg, canvas'] },
  { name: 'minis', alt: 'The collection', open: '#/inseln', expect: [{ text: 'My Minis' }, { text: 'Ember' }], act: async (page) => { await page.getByRole('heading', { name: 'My Minis' }).last().evaluate((e) => { e.style.scrollMarginTop = '28px'; e.scrollIntoView({ block: 'start' }); }); await wait(900); } },
  { name: 'break', alt: 'A Mini rests during the break', open: `#/review/${ID.bio}`, settings: () => helper('pause', { dauer: 5 * MIN, pausenEnde: NOW + 4.8 * MIN }), expect: [SEL.room] },
];

// A clip is recorded while `play` runs. Its first frame stands in for readers who prefer less motion.
export const CLIPS = [
  { name: 'clip-canvas', alt: 'Writing connected notes', open: `#/board/${ID.board}`, expect: [SEL.board, { text: 'Calvin cycle' }], settings: () => ({ ['cam:' + ID.board]: { x: -142, y: -310, z: 0.74 } }),
    play: async (page) => {
      await wait(500);
      const [x, y] = await page.evaluate(() => { const b = document.querySelector('.toolbar').parentElement.getBoundingClientRect(); return [b.left + b.width * .22, b.top + b.height * .12]; });
      await page.mouse.move(x, y, { steps: 12 }); await page.mouse.dblclick(x, y); await wait(350);
      await page.keyboard.type('Leaf', { delay: 80 }); await page.keyboard.press('Tab'); await wait(450);
      await page.keyboard.type('Stomata let CO₂ in', { delay: 45 }); await page.keyboard.press('Enter'); await wait(450);
      await page.keyboard.type('Chlorophyll absorbs light', { delay: 45 }); await wait(300);
      await page.keyboard.press('Escape'); await wait(250); await page.keyboard.press('Escape'); await page.keyboard.press('Shift+Digit1'); await wait(1500);
    } },
  { name: 'clip-review', alt: 'Answering cards', open: `#/review/${ID.jp}`, expect: [SEL.card],
    play: async (page) => { await wait(700); for (const key of ['3', '2', '4']) { await page.keyboard.press('Space'); await wait(1100); await page.keyboard.press(key); await wait(1000); } } },
  { name: 'clip-break', alt: 'A Mini takes the card away until you rest', open: `#/review/${ID.bio}`, settings: () => helper('stups'), expect: [SEL.helper],
    ready: () => wait(2200), play: async (page) => { await wait(300); await page.keyboard.press('Space'); await wait(1000); await page.keyboard.press('3'); await wait(9000); } },
];
