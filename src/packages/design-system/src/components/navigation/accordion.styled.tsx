import { keyframes, styled } from 'next-yak';
import { Accordion } from 'radix-ui';

import { focusRing } from '../../styles/focus';

const expand = keyframes`
  from {
    height: 0;
    opacity: 0;
  }
  to {
    height: var(--radix-accordion-content-height);
    opacity: 1;
  }
`;

const collapse = keyframes`
  from {
    height: var(--radix-accordion-content-height);
    opacity: 1;
  }
  to {
    height: 0;
    opacity: 0;
  }
`;

export const StyledAccordionItem = styled(Accordion.Item)`
  border-bottom: var(--border-width) solid var(--border);
`;

export const AccordionHeader = styled(Accordion.Header)`
  display: flex;
  margin: 0;
`;

export const StyledAccordionTrigger = styled(Accordion.Trigger)`
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-3) 0;
  border: 0;
  border-radius: var(--radius-xs);
  background: none;
  color: var(--text);
  font: inherit;
  font-weight: var(--font-weight-semibold);
  text-align: left;
  cursor: pointer;
  transition: var(--transition-colors);

  ${focusRing};

  &:hover {
    color: var(--accent-text);
  }

  & > svg {
    flex: none;
    width: var(--icon-size-md);
    height: var(--icon-size-md);
    color: var(--muted);
    transition: transform var(--duration-base) var(--ease-out);
  }

  &[data-state='open'] > svg {
    transform: rotate(180deg);
  }
`;

export const StyledAccordionContent = styled(Accordion.Content)`
  overflow: hidden;
  color: var(--text-2);

  &[data-state='open'] {
    animation: ${expand} var(--duration-base) var(--ease-out);
  }

  &[data-state='closed'] {
    animation: ${collapse} var(--duration-fast) var(--ease-in);
  }

  @media (prefers-reduced-motion: reduce) {
    &[data-state='open'],
    &[data-state='closed'] {
      animation: none !important;
    }
  }
`;

export const AccordionContentInner = styled.div`
  padding-bottom: var(--space-3);
`;
