import { css, styled } from 'next-yak';

const touchButtons = css`
  @media (pointer: coarse) {
    & button {
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const SecretsRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
  max-width: 75ch;
`;

export const SecretItems = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;

  & > li + li {
    margin-top: var(--space-3);
    padding-top: var(--space-3);
    border-top: var(--border-width) solid var(--divider);
  }
`;

export const SecretRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

export const SecretHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
`;

export const SecretName = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-1);
  min-width: 0;
  max-width: 100%;

  && > :first-child {
    min-width: 0;
    margin-inline-end: var(--space-1);
    font-weight: var(--font-weight-medium);
    overflow-wrap: anywhere;
  }
`;

// Wraps below the name as a whole, so that the button never stands alone at the end of a line
export const SecretSharing = styled.div`
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  min-width: 0;

  ${touchButtons}
`;

export const SecretText = styled.div`
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const SecretForm = styled.form`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;

  @media (pointer: coarse) {
    & input {
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }

  ${touchButtons}
`;

export const SecretEditorFoot = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
`;

export const SecretActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-inline-start: auto;
`;
