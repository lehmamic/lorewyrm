import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import {
  WorkspaceContent,
  WorkspaceHeader,
  WorkspaceLayout,
  WorkspaceSidebar,
  WorkspaceSubtitle,
} from './workspace-layout';

function Example() {
  return (
    <WorkspaceLayout>
      <WorkspaceSidebar aria-labelledby="npcs">
        <WorkspaceHeader>
          <h1 id="npcs">NPCs</h1>
          <WorkspaceSubtitle>The Sunken Crown</WorkspaceSubtitle>
        </WorkspaceHeader>
      </WorkspaceSidebar>
      <WorkspaceContent>Captain Vex</WorkspaceContent>
    </WorkspaceLayout>
  );
}

describe('WorkspaceLayout', () => {
  it('names the list and shows it before the content', () => {
    render(<Example />);

    const list = screen.getByRole('region', { name: 'NPCs' });
    expect(list).toHaveTextContent('The Sunken Crown');
    expect(list.compareDocumentPosition(screen.getByText('Captain Vex'))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('has no axe violations', async () => {
    const { container } = render(<Example />);

    await expectNoAxeViolations(container);
  });
});
