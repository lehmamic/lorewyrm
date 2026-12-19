import { describe, expect, it } from 'vitest';

import { createOutputWriter, type OutputPart } from './create-output-writer';

function written(shownEnd: number) {
  const parts: OutputPart[] = [];
  return { parts, writer: createOutputWriter(shownEnd, (part) => parts.push(part)) };
}

describe('createOutputWriter', () => {
  it('marks only the output that was shown before as repeated', () => {
    const { parts, writer } = written(3);
    writer.restore({ data: 'abcde', end: 5 });
    writer.add({ data: 'f', end: 6 });

    expect(parts).toEqual([
      { data: 'abc', end: 3, isRepeated: true },
      { data: 'de', end: 5, isRepeated: false },
      { data: 'f', end: 6, isRepeated: false },
    ]);
  });

  it('knows that the beginning of long output is no longer kept', () => {
    const { parts, writer } = written(12);
    writer.restore({ data: 'klmno', end: 15 });

    expect(parts).toEqual([
      { data: 'kl', end: 12, isRepeated: true },
      { data: 'mno', end: 15, isRepeated: false },
    ]);
  });
});
