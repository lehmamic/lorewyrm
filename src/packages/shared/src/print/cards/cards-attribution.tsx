import { MarkdownView } from '@lorewyrm/design-system';
import type { LocalizedText } from '@lorewyrm/plugin-api';

import { useLocalize } from '../../rule-engine/use-localize';
import { plainMarkdown } from '../print-markdown';
import { PrintCardsAttribution } from './print-card-content.styled';

export function CardsAttribution({ text }: { text: LocalizedText | null | undefined }) {
  const localize = useLocalize();

  return (
    text && (
      <PrintCardsAttribution>
        <MarkdownView components={plainMarkdown}>{localize(text)}</MarkdownView>
      </PrintCardsAttribution>
    )
  );
}
