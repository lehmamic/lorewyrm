import { css, styled } from 'next-yak';

import { ProficiencyLevel } from './proficiency-level';

export const ProficiencyMarkRoot = styled.span`
  display: inline-grid;
  flex: none;
  place-items: center;
  width: var(--icon-size-md);
  height: var(--icon-size-md);
`;

export const ProficiencyMarkDot = styled.span<{ $level: ProficiencyLevel }>`
  width: var(--space-2-5);
  height: var(--space-2-5);
  border: var(--border-width-thick) solid var(--muted);
  border-radius: var(--radius-full);

  ${({ $level }) =>
    $level === ProficiencyLevel.Half &&
    css`
      border-color: var(--accent);
      background: linear-gradient(90deg, var(--accent) 50%, transparent 50%);
    `}

  ${({ $level }) =>
    ($level === ProficiencyLevel.Proficient || $level === ProficiencyLevel.Expertise) &&
    css`
      border-color: var(--accent);
      background: var(--accent);
    `}

  ${({ $level }) =>
    $level === ProficiencyLevel.Expertise &&
    css`
      width: var(--space-2);
      height: var(--space-2);
      outline: var(--border-width-thick) solid var(--accent);
      outline-offset: var(--space-0-5);
    `}
`;
