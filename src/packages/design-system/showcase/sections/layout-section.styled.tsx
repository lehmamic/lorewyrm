import { styled } from 'next-yak';

export const Frame = styled.div`
  overflow: hidden;
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-lg);
`;

export const AsideFrame = styled(Frame)`
  display: flex;
  justify-content: space-between;
  height: calc(var(--popover-max-height) / 2);
  contain: layout;

  & > aside {
    top: 0;
    height: 100%;
  }
`;

export const ToolFrame = styled.div`
  display: flex;
  height: 100%;

  & > nav {
    top: 0;
    height: 100%;
  }
`;

export const FrameBody = styled.div`
  padding: var(--space-6);
  color: var(--muted);
  font-size: var(--font-size-sm);
`;

export const SettingsFrameBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  padding: var(--space-6);
`;
