import { EntryCard } from '../compendium/entry-card.styled';
import { LinkKind } from '../links/link-kind';
import { LinkScope } from '../links/link-scope';
import { OpenEntryWithoutText } from '../links/open-entry-without-text';
import { NotAvailable } from '../links/summary-text';
import { MarkdownText } from '../markdown/markdown-text';

type EntryTextProps = { entryId: string; text: string | undefined; isOpen: boolean };

export function EntryText({ entryId, text, isOpen }: EntryTextProps) {
  if (!isOpen) {
    return <NotAvailable />;
  }
  return text ? (
    <LinkScope self={{ kind: LinkKind.Compendium, id: entryId }}>
      <MarkdownText>{text}</MarkdownText>
    </LinkScope>
  ) : (
    <EntryCard>
      <OpenEntryWithoutText id={entryId} />
    </EntryCard>
  );
}
