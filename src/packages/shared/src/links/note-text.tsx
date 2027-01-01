import type { Explanation } from '@lorewyrm/plugin-api';

import { useMeasures } from '../measures/use-measures';
import { useLocalize } from '../rule-engine/use-localize';
import { noteParts } from './note-parts';
import { TextParts } from './text-parts';

export function NoteText({ note, self }: { note: Explanation; self?: string }) {
  const localize = useLocalize();
  const measures = useMeasures();

  return <TextParts parts={noteParts(note, localize, measures.text)} self={self} isInText />;
}
