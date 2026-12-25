import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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

function renderLocked(onValueChange = vi.fn()) {
  return render(
    <ChoiceCardGroup aria-label="World" defaultValue="own" onValueChange={onValueChange}>
      <ChoiceCard value="own" title="Own world" />
      <ChoiceCard value="locked" title="Sealed" description="Far away" lockedReason="The gate is shut." />
      <ChoiceCard value="asking" title="Cursed" choosesOnFocus={false} />
    </ChoiceCardGroup>,
  );
}

describe('ChoiceCard with a locked reason', () => {
  it('can be focused, says why and is not chosen by click or space', async () => {
    const onValueChange = vi.fn();
    const { container } = renderLocked(onValueChange);
    const locked = screen.getByRole('radio', { name: 'Sealed' });

    expect(locked).not.toBeDisabled();
    expect(locked).toHaveAttribute('aria-disabled', 'true');
    expect(locked).toHaveAccessibleDescription('Far away The gate is shut.');

    await userEvent.click(locked);
    await userEvent.keyboard(' {Enter}');

    expect(locked).toHaveFocus();
    expect(locked).not.toBeChecked();
    expect(onValueChange).not.toHaveBeenCalled();
    await expectNoAxeViolations(container);
  });

  it('lets the arrow keys pass without choosing a locked card or one that does not choose on focus', async () => {
    const onValueChange = vi.fn();
    renderLocked(onValueChange);

    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight>}');
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Sealed' })).toHaveFocus());
    await userEvent.keyboard('{/ArrowRight}{ArrowRight>}');
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Cursed' })).toHaveFocus());
    await userEvent.keyboard('{/ArrowRight}');
    expect(onValueChange).not.toHaveBeenCalled();

    await userEvent.keyboard(' ');
    expect(onValueChange).toHaveBeenCalledWith('asking');
  });
});
