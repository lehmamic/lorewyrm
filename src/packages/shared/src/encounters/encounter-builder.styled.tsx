import { styled } from 'next-yak';

import { mainArea } from '@lorewyrm/design-system';

export const EncounterRoot = styled.article`
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  min-width: 0;
`;

export const EncounterColumns = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: start;
  gap: var(--space-6) var(--space-8);

  @container ${mainArea.large} {
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
  }
`;

export const EncounterColumn = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  min-width: 0;
`;

export const EncounterHeader = styled.header`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
`;

export const EncounterHeaderActions = styled.div`
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-3);
`;

export const EncounterLinks = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--space-12) * 5)), 1fr));
  gap: var(--space-4);

  & a {
    color: var(--accent-text);
    font-size: var(--font-size-sm);
  }
`;

export const EncounterLinkField = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;

  &:focus-visible {
    border-radius: var(--radius-xs);
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
`;

export const EncounterSection = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
`;

export const EncounterSectionHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  min-height: var(--control-height-sm);
`;

export const EncounterHint = styled.p`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-sm);
`;
