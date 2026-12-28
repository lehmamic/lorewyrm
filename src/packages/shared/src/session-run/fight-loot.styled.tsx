import { css, styled } from 'next-yak';

import { mainArea } from '@lorewyrm/design-system';

export const LootSectionRoot = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
  padding: var(--space-4);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);

  @media (pointer: coarse) {
    & button:not([role='checkbox']) {
      min-width: calc(var(--space-12) - var(--space-1));
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const LootSectionHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-1) var(--space-4);
`;

export const LootLines = styled.ul`
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const LootLineRoot = styled.li<{ $isDone: boolean }>`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) fit-content(50%);
  align-items: start;
  gap: var(--space-2) var(--space-3);
  padding: var(--space-3) 0;

  & + & {
    border-top: var(--border-width) solid var(--border);
  }

  &:last-child {
    padding-bottom: 0;
  }

  ${({ $isDone }) =>
    $isDone &&
    css`
      color: var(--text-2);
    `}

  @container ${mainArea.phone} {
    grid-template-columns: auto minmax(0, 1fr);
  }
`;

export const LootCheck = styled.span`
  position: relative;
  display: grid;
  place-items: center;
  height: var(--space-6);

  @media (pointer: coarse) {
    & > button::before {
      position: absolute;
      width: calc(var(--space-12) - var(--space-1));
      height: calc(var(--space-12) - var(--space-1));
      content: '';
      inset: 50% auto auto 50%;
      transform: translate(-50%, -50%);
    }
  }
`;

export const LootFacts = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const LootTitle = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
  font-weight: var(--font-weight-medium);
`;

export const LootCount = styled.span`
  color: var(--text-2);
  font-variant-numeric: tabular-nums;
`;

export const LootHandedOut = styled.span`
  display: flex;
  align-items: center;
  gap: var(--space-1-5);
  color: var(--text-2);
  font-size: var(--font-size-sm);

  & > svg {
    flex: none;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
    color: var(--success);
  }
`;

export const LootActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-2);
  min-width: 0;

  & > button {
    max-width: 100%;
    height: auto;
    min-height: var(--control-height-sm);
    white-space: normal;
  }

  @container ${mainArea.phone} {
    grid-column: 2;
    justify-content: flex-start;
  }
`;

export const LootResult = styled.strong`
  min-width: 0;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;

  /* Stays in the page, so that its first text is announced */
  &:empty {
    margin-inline-end: calc(-1 * var(--space-2));
  }
`;

export const GiveBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  width: calc(var(--dialog-width-sm) / 2);
  max-width: 100%;
`;

export const GiveCharacters = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);

  & > button {
    justify-content: flex-start;
    height: auto;
    min-height: var(--control-height-md);
    white-space: normal;
    text-align: start;
    overflow-wrap: anywhere;
  }

  @media (pointer: coarse) {
    & > button {
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const EndedStatus = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-0-5);
  min-width: 0;
`;
