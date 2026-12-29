import { Fragment, type ReactNode } from 'react';

import { useCompendiumPeek } from '../compendium/compendium-peek-context';
import { type LinkedPart, linkedParts } from './auto-link';
import { LinkScopeKind } from './can-link';
import { EntryRefLink } from './entry-ref-link';
import { useLinkIndex } from './link-index-context';
import { LinkKind } from './link-kind';
import { LinkScope, useLinkRules } from './link-scope';

export type PluginTextProps = {
  children: string;
  self?: string;
  isTermList?: boolean;
  // The language the text is written in, when it is known
  language?: string;
};

type PluginLinesProps = {
  lines: readonly string[];
  self?: string;
  isTermList?: boolean;
  language?: string;
  renderLine: (line: ReactNode) => ReactNode;
};

function PlainLines({ lines, renderLine }: PluginLinesProps) {
  return lines.map((line, position) => <Fragment key={position}>{renderLine(line)}</Fragment>);
}

function LinkedLine({ parts }: { parts: readonly LinkedPart[] }) {
  return parts.map(({ text, target }, position) =>
    target ? (
      <EntryRefLink key={position} reference={target} isQuiet>
        {text}
      </EntryRefLink>
    ) : (
      <Fragment key={position}>{text}</Fragment>
    ),
  );
}

function LinkedLines({ lines, self, isTermList = false, language, renderLine }: PluginLinesProps) {
  const index = useLinkIndex();
  const inherited = useLinkRules();
  const ownRef = self ? { kind: LinkKind.Compendium, id: self } : (inherited.self ?? undefined);

  if (!index) {
    return <PlainLines lines={lines} renderLine={renderLine} />;
  }

  const rules = { scope: LinkScopeKind.Compendium, self: ownRef ?? null };
  const match = isTermList ? index.listMatcherFor(rules.scope, language) : index.matcherFor(rules.scope, language);
  const options = { match, rules };
  const mentioned = new Set<string>();

  return (
    <LinkScope scope={rules.scope} self={ownRef}>
      {lines.map((line, position) => (
        <Fragment key={position}>{renderLine(<LinkedLine parts={linkedParts(line, options, mentioned)} />)}</Fragment>
      ))}
    </LinkScope>
  );
}

export function PluginLines(props: PluginLinesProps) {
  const peek = useCompendiumPeek();

  return peek ? <LinkedLines {...props} /> : <PlainLines {...props} />;
}

export function PluginText({ children, ...props }: PluginTextProps) {
  return <PluginLines lines={[children]} {...props} renderLine={(line) => line} />;
}
