import { styled } from 'next-yak';

export const LootItems = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const LootRow = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
`;

export const LootName = styled.span`
  flex: 1 1 calc(var(--space-12) * 2.5);
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const LootCarriers = styled.div`
  display: flex;
  flex: 1 0 100%;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
`;

export const LootRollResult = styled.strong`
  min-width: var(--space-8);
  font-size: var(--font-size-lg);
  font-variant-numeric: tabular-nums;
`;

export const LootEditorFrame = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;

  & > [cmdk-root] {
    border: var(--border-width) solid var(--border);
    border-radius: var(--radius-md);
  }

  /* In a popover the list leaves room for the field above and the count below it. */
  & [cmdk-list] {
    max-height: clamp(
      calc(var(--space-12) * 3),
      calc(var(--radix-popover-content-available-height, 100vh) - var(--space-12) * 2.5),
      min(var(--popover-max-height), 60vh)
    );
  }
`;
