import { styled } from 'next-yak';

import { focusRing } from '../../styles/focus';
import { Badge } from '../core/badge';

export const HintMarkButton = styled.button`
  ${focusRing};
  position: relative;
  display: inline-flex;
  flex: none;
  max-width: calc(var(--space-16) + var(--space-4));
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: var(--radius-full);
  background: none;
  font: inherit;
  cursor: pointer;

  &::after {
    position: absolute;
    inset: calc(var(--space-1) * -1);
    content: '';
  }
`;

export const HintMarkBadge = styled(Badge)`
  justify-content: center;
  min-width: var(--control-height-xs);
  min-height: var(--icon-size-lg);
  padding: 0 var(--space-1-5);
`;

export const HintMarkPanel = styled.div`
  max-width: calc(var(--space-16) * 4);
  overflow-wrap: anywhere;
`;

export const HintMarkTitle = styled.p`
  margin: 0;
  font-weight: var(--font-weight-semibold);
`;

export const HintMarkReason = styled.p`
  margin: var(--space-1) 0 0;
  color: var(--text-2);
`;
