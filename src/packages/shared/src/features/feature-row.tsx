import { type ReactNode, useId } from 'react';

import { LinkKind } from '../links/link-kind';
import { LinkScope } from '../links/link-scope';
import { MarkdownText } from '../markdown/markdown-text';
import { FeatureCard, FeatureHead, FeatureName } from './feature-row.styled';
import { SummarizedText } from './summarized-text';

type FeatureRowProps = {
  entryId?: string;
  name: ReactNode;
  marks?: ReactNode;
  origin?: ReactNode;
  action?: ReactNode;
  text?: string | null;
  summary?: string | null;
  children?: ReactNode;
};

export function FeatureRow({ entryId, name, marks, origin, action, text, summary, children }: FeatureRowProps) {
  const nameId = useId();

  return (
    <FeatureCard aria-labelledby={nameId}>
      <FeatureHead>
        <FeatureName id={nameId}>{name}</FeatureName>
        {marks}
        {action}
        {origin}
      </FeatureHead>
      {entryId && (
        <SummarizedText
          self={entryId}
          summary={summary}
          text={
            text ? (
              <LinkScope self={{ kind: LinkKind.Compendium, id: entryId }}>
                <MarkdownText>{text}</MarkdownText>
              </LinkScope>
            ) : null
          }
        />
      )}
      {children}
    </FeatureCard>
  );
}
