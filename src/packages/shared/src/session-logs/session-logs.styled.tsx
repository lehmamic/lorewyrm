import { styled } from 'next-yak';

export const LogsRoot = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
`;

export const LogsHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
`;

export const LogsActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
`;

export const LogList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const LogEntryHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: var(--space-2) var(--space-3);
`;

export const LogEntryFacts = styled.div`
  display: flex;
  flex: 1 1 calc(var(--space-12) * 4);
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const LogEntryActions = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-1);
`;

export const LogSecret = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  background: var(--surface-2);
`;

export const LogSecretHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
`;

export const LogEditorForm = styled.form`
  outline: none;
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
`;

export const LogEditorChoices = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--space-12) * 4)), 1fr));
  gap: var(--space-3);
`;

export const LogEditorActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
`;
