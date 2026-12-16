import { styled } from 'next-yak';

export const RhythmEditorRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
`;

export const RhythmSlotRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-3);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface-2);
`;

export const RhythmSlotDay = styled.div`
  width: calc(var(--space-12) * 3);
`;

export const RhythmSlotTime = styled.div`
  width: calc(var(--space-12) * 3);
`;

export const RhythmSummary = styled.p`
  margin: 0;
  color: var(--text-2);
  font-size: var(--font-size-sm);
`;
