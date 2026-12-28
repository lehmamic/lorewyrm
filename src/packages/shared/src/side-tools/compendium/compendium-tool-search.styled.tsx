import { styled } from 'next-yak';

export const ToolSearchRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
`;

export const ToolSearchFilters = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

export const ToolSearchResults = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  transition: opacity var(--duration-fast) var(--ease-out);

  &[aria-busy='true'] {
    opacity: 0.6;
  }
`;

export const ToolEntryList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-0-5);
  margin: 0 calc(var(--space-2) * -1);
  padding: 0;
  list-style: none;

  & h3 {
    padding: var(--space-3) var(--space-2) var(--space-1);
  }

  & ul {
    margin: 0;
  }
`;

export const ToolEntryButton = styled.button`
  display: flex;
  align-items: center;
  gap: var(--space-2);
  width: 100%;
  min-width: 0;
  min-height: var(--control-height-lg);
  padding: var(--space-1) var(--space-2);
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: var(--transition-colors);

  &:hover {
    background: var(--hover);
  }

  &:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }

  & > svg {
    flex: none;
    width: var(--icon-size-md);
    height: var(--icon-size-md);
    color: var(--muted);
  }
`;

export const ToolEntryName = styled.span`
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const ToolEntryType = styled.span`
  flex: none;
  color: var(--text-2);
  font-size: var(--font-size-xs);
`;

export const ToolEntryText = styled.span`
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  color: var(--muted);
  font-size: var(--font-size-xs);
`;
