import { describe, expect, it } from 'vitest';

import { countHabits, writtenTexts } from './habits.ts';

const found = (text: string) => countHabits(text).found.map(({ habit }) => habit);

describe('countHabits', () => {
  it.each([
    ['Der Schmied – ein stiller Mann – nickt.', ['dash', 'dash']],
    ['The bell—cracked since spring—rings.', ['dash', 'dash']],
    ['Sie ist nicht nur Wirtin, sondern auch Hehlerin.', ['two halves']],
    ['It is not just a bridge, it is a promise.', ['two halves']],
    ["It isn't just a bridge, it's a promise.", ['two halves']],
    ['Das ist nicht bloß ein Hof, sondern ein Versprechen.', ['two halves']],
    ['Er ist nicht nur alt, er ist krank.', ['two halves']],
    ['Der Turm ist einzigartig, a testament to courage.', ['word', 'word']],
    ['Gerne! Hier ist der Text 🎲', ['emoji', 'chat phrase']],
  ])('finds the habits in "%s"', (text, expected) => {
    expect(found(text)).toEqual(expected);
  });

  it('takes no list, table, range, compound or plain "nicht" for a habit', () => {
    const text = [
      '- Die Mühle steht leer.\n- Der Bach ist trocken.',
      '| Ort | Preis |\n| --- | - |\n| Mühle | 3 – 5 Silber |',
      'Offen von 19 – 21 Uhr. Im Testament steht 3–5. Edda dient als Zöllnerin.',
      'Ein Not-Ausgang. Er kommt nicht, sondern schickt den Boten.',
      'The guard, sure of himself, is not here.',
    ].join('\n\n');

    expect(countHabits(text).found).toEqual([]);
  });

  it('says where it found one and counts the words', () => {
    expect(countHabits('Der Schmied – müde – nickt.')).toEqual({
      found: [
        { habit: 'dash', text: 'Der Schmied – müde – nickt.' },
        { habit: 'dash', text: 'Der Schmied – müde – nickt.' },
      ],
      words: 4,
    });
  });
});

describe('writtenTexts', () => {
  it('keeps what was saved apart from the answer, without failed calls', () => {
    const turns = [
      {
        answer: 'Saved.',
        calls: [
          {
            name: 'update_article',
            input: { articleId: 'a-1', content: 'New text.', npc: { secret: 'Hidden rope.' } },
            isError: false,
          },
          { name: 'update_article', input: { content: 'New text.' }, isError: false },
          { name: 'update_article', input: { content: 'Refused text.' }, isError: true },
          { name: 'search_content', input: { query: 'old rope' }, isError: false },
        ],
      },
    ];

    expect(writtenTexts({ skills: [], turns })).toEqual(['New text.\n\nHidden rope.', 'Saved.']);
  });
});
