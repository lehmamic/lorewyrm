import { useLingui } from '@lingui/react/macro';
import { Check, X } from 'lucide-react';

import { DescriptionDetails, DescriptionItem, DescriptionTerm, VisuallyHidden } from '@lorewyrm/design-system';

import { Requirement, RequirementList } from './requirement-lines.styled';

export type RequirementLine = { text: string; met: boolean };

export function missingLineIds(lines: readonly RequirementLine[], idPrefix: string): string | undefined {
  return lines.flatMap(({ met }, index) => (met ? [] : [`${idPrefix}-${index}`])).join(' ') || undefined;
}

type RequirementLinesProps = { lines: readonly RequirementLine[]; idPrefix: string };

export function RequirementLines({ lines, idPrefix }: RequirementLinesProps) {
  const { t } = useLingui();

  return (
    lines.length > 0 && (
      <RequirementList aria-label={t`Requirements`}>
        {lines.map(({ text, met }, index) => (
          <Requirement key={index} id={`${idPrefix}-${index}`} $isMet={met}>
            {met ? <Check aria-hidden /> : <X aria-hidden />}
            <span>
              <VisuallyHidden>{met ? t`Met:` : t`Missing:`} </VisuallyHidden>
              {text}
            </span>
          </Requirement>
        ))}
      </RequirementList>
    )
  );
}

export function Fact({ term, value }: { term: string; value: string }) {
  return (
    <DescriptionItem>
      <DescriptionTerm>{term}</DescriptionTerm>
      <DescriptionDetails>{value}</DescriptionDetails>
    </DescriptionItem>
  );
}
