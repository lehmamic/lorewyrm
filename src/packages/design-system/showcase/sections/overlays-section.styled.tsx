import { styled } from 'next-yak';

export const FormLabel = styled.label`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  color: var(--text-2);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
`;

export const FormInput = styled.input`
  min-height: var(--control-height-md);
  padding: var(--space-1-5) var(--space-2-5);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--text);
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-regular);
  transition: var(--transition-colors);

  &:focus-visible {
    outline: none;
    border-color: var(--accent);
    box-shadow: var(--focus-halo);
  }
`;

export const PreviewTitle = styled.div`
  margin-bottom: var(--space-1);
  font-weight: var(--font-weight-bold);
`;

export const PreviewMeta = styled.div`
  color: var(--muted);
  font-size: var(--font-size-xs);
`;

export const PreviewText = styled.p`
  margin: var(--space-2) 0 0;
  color: var(--text-2);
`;

export const ReferenceLink = styled.a`
  color: var(--accent-text);
  font-weight: var(--font-weight-semibold);
  text-decoration: none;
  border-bottom: var(--border-width) dashed currentColor;

  &:hover {
    color: var(--accent-hover);
  }
`;

export const Hint = styled.span`
  color: var(--muted);
  font-size: var(--font-size-sm);
`;

export const SheetText = styled.p`
  margin: 0 0 var(--space-3);
  color: var(--text-2);
`;
