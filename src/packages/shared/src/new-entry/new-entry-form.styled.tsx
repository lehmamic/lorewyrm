import { styled } from 'next-yak';

export const NewEntryRoot = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  min-width: 0;
`;

export const NewEntryFields = styled.form`
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  min-width: 0;

  & :is(a, button, input) {
    scroll-margin-bottom: calc(var(--space-12) * 2);
  }
`;

export const NewEntryFacts = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--space-12) * 5)), 1fr));
  align-items: start;
  gap: var(--space-4);
`;

export const StyledNewEntryActions = styled.div`
  position: sticky;
  bottom: 0;
  z-index: var(--z-raised);
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  padding: var(--space-3) 0;
  border-top: var(--border-width) solid var(--border);
  background: var(--bg);
`;
