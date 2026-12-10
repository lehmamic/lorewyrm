import { styled } from 'next-yak';

export const ContextBarRoot = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
  min-height: var(--layout-context-bar-height);
  padding: var(--space-1-5) var(--space-3-5) var(--space-1-5) var(--space-4);
  border-bottom: var(--border-width) solid var(--border);
  background:
    linear-gradient(90deg, var(--brand-soft), transparent 60%),
    var(--bg);
`;

export const ContextBarLabelRoot = styled.span`
  flex: none;
  color: var(--muted);
  font-size: var(--font-size-2xs);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--tracking-wide);
  text-transform: uppercase;
`;

export const ContextBarContentRoot = styled.div`
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
  color: var(--text-2);
  font-size: var(--font-size-sm);
`;

export const ContextBarActionsRoot = styled.div`
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-2);
`;
