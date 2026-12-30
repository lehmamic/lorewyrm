import { styled } from 'next-yak';

export const NpcSection = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

export const NpcKeyValues = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

export const NpcSecrets = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  min-width: 0;
  padding-top: var(--space-5);
  border-top: var(--border-width) solid var(--border);
`;

export const NpcPeekSecrets = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  min-width: 0;
  padding-bottom: var(--space-5);
  border-bottom: var(--border-width) solid var(--border);
`;

// The panel is no main area of its own, so the columns of the vitals would not stack
export const NpcPeekVitals = styled.div`
  container: main / inline-size;
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  min-width: 0;
`;

export const NpcSecretsHeader = styled.header`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
`;

export const StatblockChoice = styled.div`
  display: flex;
  width: 100%;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
`;

export const StatblockChoiceName = styled.span`
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const NpcControl = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
  min-width: 0;

  &:focus-visible {
    border-radius: var(--radius-xs);
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  & > * {
    max-width: 100%;
  }
`;

export const NpcControlWide = styled.div`
  width: 100%;
`;

export const NpcLinkList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const NpcLinkItem = styled.li`
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  min-width: 0;
  font-size: var(--font-size-sm);

  & > a {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  & > svg {
    flex: none;
    width: var(--icon-size-sm);
    height: 1lh;
    color: var(--muted);
  }
`;

export const CharacterIdentity = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const NpcChoiceList = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
`;

export const NpcChoiceHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const NpcIdentity = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const NpcSheetActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
`;
