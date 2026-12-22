import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { ToolPanel, ToolPanelBody, ToolPanelHeader, ToolPanelTitle } from './tool-panel';

describe('ToolPanel', () => {
  it('has a title, actions and a close button', async () => {
    const onClose = vi.fn();
    const { container } = render(
      <ToolPanel>
        <ToolPanelHeader actions={<button type="button">Open</button>} closeLabel="Close" onClose={onClose}>
          <ToolPanelTitle>Bandit</ToolPanelTitle>
        </ToolPanelHeader>
        <ToolPanelBody>Medium humanoid</ToolPanelBody>
      </ToolPanel>,
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Bandit' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalledOnce();
    await expectNoAxeViolations(container);
  });

  it('hides a tool that stays mounted', () => {
    render(<ToolPanel hidden>List</ToolPanel>);

    expect(screen.getByText('List')).not.toBeVisible();
  });
});
