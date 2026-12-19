import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Globe, Map as MapIcon } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { ChoiceCard, ChoiceCardGroup } from './choice-card';

function renderGroup(onValueChange = vi.fn()) {
  return render(
    <ChoiceCardGroup aria-label="World" defaultValue="own" onValueChange={onValueChange}>
      <ChoiceCard value="own" title="Own world" description="Build it from scratch" icon={<Globe />} />
      <ChoiceCard value="setting" title="Official setting" icon={<MapIcon />} />
      <ChoiceCard value="later" title="Later" disabled />
    </ChoiceCardGroup>,
  );
}

describe('ChoiceCard', () => {
  it('selects a card by click and by arrow key', async () => {
    const onValueChange = vi.fn();
    renderGroup(onValueChange);

    expect(screen.getByRole('radio', { name: 'Own world' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Own world' })).toHaveAccessibleDescription('Build it from scratch');
    await userEvent.click(screen.getByRole('radio', { name: /Official setting/ }));
    expect(onValueChange).toHaveBeenLastCalledWith('setting');

    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByRole('radio', { name: /Own world/ })).toHaveFocus();

    await userEvent.keyboard(' ');
    expect(onValueChange).toHaveBeenLastCalledWith('own');
  });

  it('does not select a disabled card', () => {
    renderGroup();

    expect(screen.getByRole('radio', { name: 'Later' })).toBeDisabled();
  });

  it('shows the image of an option without naming it and drops a broken one', async () => {
    const { container } = render(
      <ChoiceCardGroup aria-label="Class">
        <ChoiceCard value="guard" title="Guard" image="/images/guard" />
        <ChoiceCard value="seer" title="Seer" />
      </ChoiceCardGroup>,
    );

    const images = container.querySelectorAll('img');
    expect(images).toHaveLength(1);
    expect(images[0]).toHaveAttribute('src', '/images/guard');
    expect(screen.getByRole('radio', { name: 'Guard' })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    fireEvent.error(images[0]!);
    expect(container.querySelector('img')).not.toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = renderGroup();

    await expectNoAxeViolations(container);
  });
});
