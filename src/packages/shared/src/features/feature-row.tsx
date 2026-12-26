import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useId } from 'react';

import { Expandable } from '@lorewyrm/design-system';

import { LinkKind } from '../links/link-kind';
import { LinkScope } from '../links/link-scope';
import { MarkdownText } from '../markdown/markdown-text';
import { FeatureCard, FeatureHead, FeatureName } from './feature-row.styled';

type FeatureRowProps = {
  entryId?: string;
  name: ReactNode;
  marks?: ReactNode;
  origin?: ReactNode;
  action?: ReactNode;
  text?: string | null;
  children?: ReactNode;
};

export function FeatureRow({ entryId, name, marks, origin, action, text, children }: FeatureRowProps) {
  const { t } = useLingui();
  const nameId = useId();

  return (
    <FeatureCard aria-labelledby={nameId}>
      <FeatureHead>
        <FeatureName id={nameId}>{name}</FeatureName>
        {marks}
        {action}
        {origin}
      </FeatureHead>
      {entryId && text && (
        <Expandable moreLabel={t`Show more`} lessLabel={t`Show less`}>
          <LinkScope self={{ kind: LinkKind.Compendium, id: entryId }}>
            <MarkdownText>{text}</MarkdownText>
          </LinkScope>
        </Expandable>
      )}
      {children}
    </FeatureCard>
  );
}
