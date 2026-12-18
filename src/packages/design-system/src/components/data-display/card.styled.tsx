import { css, styled } from 'next-yak';
import { Slot } from 'radix-ui';

import { focusRing } from '../../styles/focus';
import { CardVariant } from './card-variant';

const cardStyles = css<{ $variant: CardVariant }>`
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
  padding: var(--space-4) var(--space-5);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);
  color: var(--text);
  text-decoration: none;
  transition: var(--transition-colors);

  ${({ $variant }) =>
    $variant === CardVariant.Interactive &&
    css`
      cursor: pointer;

      &:hover {
        border-color: var(--accent);
        background: var(--surface-2);
      }

      ${focusRing};
    `}

  ${({ $variant }) =>
    $variant === CardVariant.Hero &&
    css`
      border-color: transparent;
      background:
        linear-gradient(var(--surface), var(--surface)) padding-box,
        var(--grad-brand) border-box;

      &::before {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: inherit;
        background: radial-gradient(120% 80% at 0% 0%, var(--brand-soft), transparent 60%);
        pointer-events: none;
      }

      & > * {
        position: relative;
      }
    `}
`;

export const StyledCard = styled.div<{ $variant: CardVariant }>`
  ${cardStyles};
`;

export const StyledCardSlot = styled(Slot.Root)<{ $variant: CardVariant }>`
  ${cardStyles};
`;

export const CardHeader = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
`;

export const CardTitle = styled.h3`
  margin: 0;
  color: var(--text);
  font-family: var(--font-heading);
  font-size: var(--font-size-md);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--tracking-tight);
  line-height: var(--line-height-snug);
  text-wrap: balance;
  overflow-wrap: break-word;
`;

export const CardDescription = styled.p`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-normal);
  overflow-wrap: break-word;
`;

export const CardContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  color: var(--text-2);
`;

export const CardFooter = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  margin-top: auto;
`;
