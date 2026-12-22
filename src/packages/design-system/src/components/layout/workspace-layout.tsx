import type { ComponentProps } from 'react';

import {
  WorkspaceContentRoot,
  WorkspaceHeaderRoot,
  WorkspaceLayoutRoot,
  WorkspaceSidebarRoot,
  WorkspaceSubtitleRoot,
} from './workspace-layout.styled';

export function WorkspaceLayout(props: ComponentProps<'div'>) {
  return <WorkspaceLayoutRoot {...props} />;
}

export function WorkspaceSidebar(props: ComponentProps<'section'>) {
  return <WorkspaceSidebarRoot {...props} />;
}

export function WorkspaceHeader(props: ComponentProps<'header'>) {
  return <WorkspaceHeaderRoot {...props} />;
}

export function WorkspaceSubtitle(props: ComponentProps<'p'>) {
  return <WorkspaceSubtitleRoot {...props} />;
}

export function WorkspaceContent(props: ComponentProps<'div'>) {
  return <WorkspaceContentRoot {...props} />;
}
