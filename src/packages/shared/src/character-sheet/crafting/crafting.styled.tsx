import { styled } from 'next-yak';

import { DialogContent } from '@lorewyrm/design-system';

export const CraftingBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;

  & > button {
    align-self: flex-start;
  }

  @media (pointer: coarse) {
    & :is(button, input) {
      min-height: calc(var(--space-12) - var(--space-1));
    }

    & button {
      min-width: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const CraftingDialogContent = styled(DialogContent)`
  /* Keeps the footer rounded and the body scrolling around the form. */
  & > form {
    display: flex;
    flex-direction: column;
    min-height: 0;
    border-radius: inherit;
  }

  @media (pointer: coarse) {
    & :is(button, input) {
      min-height: calc(var(--space-12) - var(--space-1));
    }

    & :is(button) {
      min-width: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const WorkList = styled.ul`
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  min-width: 0;
  max-width: 50rem;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const WorkItem = styled.li`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  padding-block: var(--space-3);
  border-bottom: var(--border-width) solid var(--divider);

  &:first-child {
    padding-top: 0;
  }
`;

export const WorkHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-1) var(--space-4);
  min-width: 0;
`;

export const WorkName = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--space-2);
  min-width: 0;
  font-weight: var(--font-weight-medium);
  overflow-wrap: anywhere;
`;

export const WorkProgress = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1-5);
  min-width: 0;
`;

export const WorkDays = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--space-1) var(--space-4);
  font-variant-numeric: tabular-nums;
`;

export const WorkActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2) var(--space-4);
  min-width: 0;
`;

export const WorkHelpers = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-2);

  & > :last-child {
    max-width: calc(var(--space-12) * 2.75);
  }

  @media (pointer: coarse) {
    & > :last-child {
      max-width: calc(var(--space-12) * 3);
    }
  }

  /* Keeps the tools beside "Add a day" on a narrow sheet. */
  @container (max-width: 460px) {
    order: 1;
    flex-basis: 100%;
  }
`;

export const WorkTools = styled.div`
  display: flex;
  gap: var(--space-1);
  margin-inline-start: auto;
`;

export const RecipeResult = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
`;

export const Verdict = styled.p<{ $isPossible: boolean }>`
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  color: var(--text);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);

  & > svg {
    flex: none;
    width: var(--icon-size-md);
    height: var(--icon-size-md);
    color: ${({ $isPossible }) => ($isPossible ? 'var(--success)' : 'var(--danger)')};
  }
`;

export const RequirementList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-1-5);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const Requirement = styled.li<{ $isMet: boolean }>`
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  min-width: 0;
  color: var(--text);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-normal);
  overflow-wrap: anywhere;

  & > svg {
    flex: none;
    width: var(--icon-size-md);
    height: var(--icon-size-md);
    margin-top: var(--space-0-5);
    color: ${({ $isMet }) => ($isMet ? 'var(--success)' : 'var(--danger)')};
  }
`;

export const TermsRow = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--space-16) * 2.5)), 1fr));
  align-items: start;
  gap: var(--space-3);
`;

export const RecipePlaceholder = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
`;
