import { EntryCard } from '../compendium/entry-card.styled';
import { LinkKind } from '../links/link-kind';
import { LinkScope } from '../links/link-scope';
import { OpenEntryWithoutText } from '../links/open-entry-without-text';
import { NotAvailable, SummaryText } from '../links/summary-text';
import { MarkdownText } from '../markdown/markdown-text';

type EntryTextProps = { entryId: string; text: string | undefined; summary?: string; isOpen: boolean };

export function EntryText({ entryId, text, summary, isOpen }: EntryTextProps) {
  if (!isOpen) {
    return <NotAvailable />;
  }
  return text ? (
    <LinkScope self={{ kind: LinkKind.Compendium, id: entryId }}>
      <MarkdownText>{text}</MarkdownText>
    </LinkScope>
  ) : (
    <EntryCard>
      <OpenEntryWithoutText id={entryId} fallback={summary && <SummaryText>{summary}</SummaryText>} />
    </EntryCard>
  );
}
