import { render, screen } from '@testing-library/react';
import { Bell } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { CountBadge } from './count-badge';
import { IconButton } from './icon-button';

function renderBadge(count: number) {
  return render(
    <CountBadge count={count}>
      <IconButton label={`Inbox, ${count} unread`} icon={<Bell aria-hidden />} />
    </CountBadge>,
  );
}

describe('CountBadge', () => {
  it('shows the count next to a control that names it', async () => {
    const { container } = renderBadge(3);

    expect(screen.getByText('3')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('button', { name: 'Inbox, 3 unread' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('caps a large count', () => {
    renderBadge(12);

    expect(screen.getByText('9+')).toBeInTheDocument();
  });

  it('shows nothing at zero', () => {
    const { container } = renderBadge(0);

    expect(container).toHaveTextContent('');
  });
});
