import { css, styled } from 'next-yak';

import { mainArea } from '@lorewyrm/design-system';

export const SceneColumns = styled.div<{ $hasNotes: boolean }>`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: start;
  gap: var(--space-6);

  @container ${mainArea.fromTablet} {
    grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
    grid-template-rows: auto auto 1fr;
  }

  @container ${mainArea.fromLaptop} {
    grid-template-columns: minmax(0, 1.2fr) minmax(0, 2.2fr) minmax(0, 1.2fr);
    grid-template-rows: auto 1fr;
  }

  ${({ $hasNotes }) =>
    $hasNotes &&
    css`
      @container ${mainArea.large} {
        grid-template-columns: minmax(0, 1.2fr) minmax(0, 2.2fr) minmax(0, 1.2fr) minmax(0, 1.4fr);
      }
    `}
`;

const area = css`
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  min-width: 0;

  &:empty {
    display: none;
  }
`;

// Placement is CSS only, so that a change of width never remounts an area.
export const CastArea = styled.div`
  ${area};

  @container ${mainArea.fromTablet} {
    grid-column: 2;
  }

  @container ${mainArea.fromLaptop} {
    grid-column: 1;
  }
`;

export const FromArea = styled.div`
  ${area};

  @container ${mainArea.fromTablet} {
    grid-column: 2;
  }

  @container ${mainArea.fromLaptop} {
    grid-column: 1;
  }
`;

export const NowArea = styled.div`
  ${area};

  @container ${mainArea.fromTablet} {
    grid-column: 1;
    grid-row: 1 / span 3;
  }

  @container ${mainArea.fromLaptop} {
    grid-column: 2;
    grid-row: 1 / span 2;
  }
`;

export const AheadArea = styled.div`
  ${area};

  @container ${mainArea.fromTablet} {
    grid-column: 2;
  }

  @container ${mainArea.fromLaptop} {
    grid-column: 3;
    grid-row: 1 / span 2;
  }
`;

export const NotesArea = styled.div`
  ${area};
  grid-column: 1 / -1;

  @container ${mainArea.large} {
    grid-column: 4;
    grid-row: 1 / span 2;
  }
`;

export const SceneColumn = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
`;

export const NotesColumn = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
`;

export const ColumnHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
`;

export const SceneBlock = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

export const ColumnHint = styled.p`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-sm);
`;

export const PlainList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const NpcAddForm = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
`;

export const PathList = styled.ol`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const PathItem = styled.li<{ $isCurrent: boolean }>`
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-height: var(--control-height-sm);
  color: var(--text-2);
  font-size: var(--font-size-sm);
  overflow-wrap: anywhere;

  & > svg {
    flex: none;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
    color: var(--muted);
  }

  & a {
    color: inherit;
  }

  ${({ $isCurrent }) =>
    $isCurrent &&
    css`
      color: var(--text);
      font-weight: var(--font-weight-semibold);
    `}
`;

export const PathText = styled.span`
  flex: 1;
  min-width: 0;
`;

export const IncomingItem = styled.li<{ $isTaken: boolean }>`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
  padding: var(--space-2) var(--space-3);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  color: var(--muted);
  font-size: var(--font-size-sm);
  overflow-wrap: anywhere;

  & a {
    color: inherit;
  }

  ${({ $isTaken }) =>
    $isTaken &&
    css`
      border-color: var(--accent);
      background: var(--accent-soft);
      color: var(--text);
    `}
`;

export const IncomingMark = styled.span`
  display: inline-flex;
  align-items: center;
  gap: var(--space-1-5);
  font-size: var(--font-size-xs);

  & svg {
    flex: none;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;

export const IncomingName = styled.span`
  font-weight: var(--font-weight-semibold);
`;

export const ReadAloud = styled.div`
  padding: var(--space-4) var(--space-5);
  border-left: var(--space-1) solid var(--accent);
  border-radius: var(--radius-md);
  background: var(--surface-2);
  font-family: var(--font-serif);
  font-size: var(--font-size-lg);
  line-height: var(--line-height-relaxed);

  & > * {
    font-size: inherit;
    line-height: inherit;
  }
`;

export const SceneTitle = styled.div`
  & a {
    color: inherit;
  }

  & :focus-visible {
    border-radius: var(--radius-xs);
  }
`;

export const EncounterLine = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2) var(--space-4);
  padding: var(--space-3) var(--space-4);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
`;

export const EncounterFacts = styled.div`
  display: flex;
  flex: 1 1 calc(var(--space-12) * 3);
  flex-direction: column;
  gap: var(--space-0-5);
  min-width: 0;
  color: var(--muted);
  font-size: var(--font-size-sm);
  overflow-wrap: anywhere;

  & strong {
    color: var(--text);
    font-weight: var(--font-weight-semibold);
  }
`;

export const TransitionList = styled.ol`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const TransitionButton = styled.button`
  width: 100%;
  font: inherit;
  text-align: left;
  overflow-wrap: anywhere;
`;

export const TransitionHeading = styled.span`
  display: flex;
  align-items: baseline;
  gap: var(--space-2);
  font-weight: var(--font-weight-semibold);
`;

export const TransitionCondition = styled.span`
  color: var(--text-2);
  font-size: var(--font-size-sm);
`;

export const NoteForm = styled.form`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);

  & > :first-child {
    width: 100%;
  }
`;

export const PlayedHistory = styled.p`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1) var(--space-2);
  margin: 0;
  color: var(--text-2);
  font-size: var(--font-size-sm);
  overflow-wrap: anywhere;

  & > svg {
    flex: none;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }

  & > a {
    display: inline-flex;
    align-items: center;
    min-height: var(--space-6);
    color: var(--accent-text);
  }
`;

export const TransitionHistory = styled.span`
  display: inline-flex;
  align-items: flex-start;
  gap: var(--space-1);
  color: var(--text-2);
  font-size: var(--font-size-sm);

  & > svg {
    flex: none;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;
