import { type PrintedCharacter, type PrintPack, readPrintPack } from './print-api';

const extraTools = ['long-saw', 'ash-lance', 'storm-lantern'].map((tool) => `cinder-watch:tool:${tool}`);

const sentence = {
  en: 'The watch passes this lesson on beside the brazier, slowly and more than once.',
  de: 'Die Wacht gibt diese Lehre am Kohlebecken weiter, langsam und mehr als einmal.',
};

export const belongings = Array.from({ length: 30 }, (_, index) => `Coil of tarred rope number ${index + 1}`);

export const noteLines = Array.from(
  { length: 30 },
  (_, index) =>
    `Night ${index + 1}: the bell rang twice, the east roof smoked, and nobody could say who had left the lamp.`,
);

export const fullCharacter: PrintedCharacter = {
  name: 'Aria Lantern-Keeper of the Eastern Tower',
  state: {
    systemId: 'cinder-watch',
    level: 3,
    values: { might: 4, quickness: 3 },
    choices: {
      'cinder-watch:calling:warden#drills': { entries: ['cinder-watch:tool:fire-hook', 'cinder-watch:tool:sling'] },
      'create#watchword': { options: ['steady'] },
      'create#home': { options: ['tower'] },
    },
    entries: [{ id: 'cinder-watch:calling:warden' }, ...extraTools.map((id) => ({ id }))],
  },
  play: {
    inventory: Object.fromEntries(belongings.map((name, index) => [`own-${index}`, { name, quantity: 1 }])),
    notes: noteLines.join('\n'),
  },
};

export function fullPack(): PrintPack {
  const pack = readPrintPack();
  for (const entry of pack.entries.filter(({ type }) => type === 'tool')) {
    const long = (language: 'en' | 'de') => [entry.description[language], ...Array(3).fill(sentence[language])];
    entry.description = { en: long('en').join(' '), de: long('de').join(' ') };
  }
  pack.attribution = {
    en: 'Cinder Watch is an invented sample system. Its tools and callings belong to no book.',
    de: 'Die Glutwacht ist ein erfundenes Beispielsystem. Werkzeug und Berufungen stehen in keinem Buch.',
  };
  pack.sheet.print.pages.push({
    width: 600,
    height: 800,
    blocks: [
      {
        id: 'attacks',
        x: 20,
        y: 20,
        width: 560,
        height: 60,
        label: { en: 'Attacks', de: 'Angriffe' },
        parts: [{ kind: 'attacks', rows: 3 }],
      },
      {
        id: 'posts',
        x: 20,
        y: 90,
        width: 560,
        height: 690,
        label: { en: 'Posts', de: 'Posten' },
        parts: [{ kind: 'fields', fields: [{ id: 'post', bind: 'name', x: 10, y: 10, width: 540 }] }],
      },
    ],
  });
  return pack;
}

const list = (kind: string, more: Record<string, unknown> = {}) => ({ kind, ...more });
const toolList = list('entries', { bind: 'entries:tool' });
const noteText = (bind: string) => list('text', { fields: [{ id: 'text', bind }] });
const blankFields = list('fields', { fields: [{ id: 'name', bind: 'name', x: 10, y: 10, width: 200 }] });

const fixedFields = list('fields', {
  height: 100,
  fields: [
    { id: 'top', bind: 'name', x: 10, y: 10, width: 200 },
    { id: 'bottom', bind: 'name', x: 10, y: 80, width: 200 },
  ],
});

export function sharingPack(): PrintPack {
  const pack = fullPack();
  const page = (...blocks: [id: string, height: number, ...parts: Record<string, unknown>[]][]) => {
    let y = 20;
    return {
      width: 600,
      height: 800,
      blocks: blocks.map(([id, height, ...parts]) => {
        const block = { id, x: 20, y, width: 560, height, label: { en: id, de: id }, parts };
        y += height + 10;
        return block;
      }),
    };
  };
  pack.sheet.print.pages = [
    page(['roomy-lists', 560, toolList, list('inventory', { columns: 2 })], ['crowded-actions', 190, list('actions')]),
    page(['short-and-long', 300, toolList, noteText('texts.notes')], ['fixed', 450, blankFields]),
    page(['roomy-table', 550, list('attacks', { rows: 3 })], ['below-table', 200, list('inventory')]),
    page(
      ['fields-and-absent-text', 550, fixedFields, noteText('texts.absent')],
      ['below-fields', 200, list('inventory')],
    ),
    page(
      ['crowded-fields', 550, fixedFields, noteText('texts.absent')],
      ['below-crowded-fields', 200, list('inventory'), noteText('texts.notes'), toolList],
    ),
    page(['absent-text', 550, noteText('texts.absent')], ['below-absent-text', 200, list('inventory')]),
  ];
  return pack;
}
