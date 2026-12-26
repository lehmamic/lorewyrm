import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Star } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Button } from '../core/button';
import { InfoPopover } from './info-popover';

const explanation = 'You move without provoking attacks.';

function renderText(onDetails = vi.fn()) {
  return render(
    <>
      <InfoPopover text="Disengage" title="Disengage">
        <p>{explanation}</p>
        <Button onClick={onDetails}>Details</Button>
      </InfoPopover>
      <input aria-label="Notes" name="notes" autoComplete="off" />
    </>,
  );
}

const trigger = () => screen.getByRole('button', { name: 'Disengage' });
const popover = () => screen.queryByRole('dialog', { name: 'Disengage' });
const wait = (milliseconds: number) => act(() => new Promise((resolve) => setTimeout(resolve, milliseconds)));

async function hoverOpen() {
  await userEvent.hover(trigger());
  return screen.findByRole('dialog', { name: 'Disengage' });
}

async function expectClosed() {
  await waitFor(() => expect(popover()).not.toBeInTheDocument());
}

describe('InfoPopover', () => {
  it('opens on hover without taking the focus and closes when the pointer leaves', async () => {
    renderText();
    screen.getByRole('textbox', { name: 'Notes' }).focus();

    await hoverOpen();
    expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveFocus();

    await userEvent.unhover(trigger());
    await expectClosed();
    expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveFocus();
  });

  it('stays open while the pointer moves into it', async () => {
    renderText();
    const content = await hoverOpen();

    await userEvent.unhover(trigger());
    await userEvent.hover(content);
    await wait(250);
    expect(popover()).toBeInTheDocument();

    await userEvent.unhover(content);
    await expectClosed();
  });

  it('does not open when the trigger appears under a resting pointer', async () => {
    renderText();

    fireEvent.pointerEnter(trigger(), { pointerType: 'mouse' });
    await wait(300);

    expect(popover()).not.toBeInTheDocument();
  });

  it('is kept by a click after hover opened it, and gets the focus', async () => {
    renderText();
    const content = await hoverOpen();

    await userEvent.click(trigger());
    expect(content).toHaveFocus();

    await userEvent.unhover(trigger());
    await wait(250);
    expect(popover()).toBeInTheDocument();
  });

  it('closes with a second click', async () => {
    renderText();

    await userEvent.click(trigger());
    await userEvent.click(trigger());

    await expectClosed();
    await wait(300);
    expect(popover()).not.toBeInTheDocument();
  });

  it('opens with a tap, keeps open and takes the focus', async () => {
    const user = userEvent.setup();
    renderText();

    await user.pointer({ keys: '[TouchA]', target: trigger() });

    expect(await screen.findByRole('dialog', { name: 'Disengage' })).toHaveFocus();
    await wait(250);
    expect(popover()).toBeInTheDocument();
  });

  it.each(['{Enter}', ' '])(
    'opens with the key "%s", reaches the button and returns the focus on Escape',
    async (key) => {
      const user = userEvent.setup();
      const onDetails = vi.fn();
      renderText(onDetails);

      await user.tab();
      await user.keyboard(key);
      expect(await screen.findByRole('dialog', { name: 'Disengage' })).toHaveFocus();
      expect(screen.getByRole('dialog')).toHaveTextContent(explanation);

      await user.tab();
      await user.keyboard('{Enter}');
      expect(onDetails).toHaveBeenCalledOnce();

      await user.keyboard('{Escape}');
      await expectClosed();
      expect(trigger()).toHaveFocus();
    },
  );

  it('takes the focus when Enter keeps what hover had opened', async () => {
    const user = userEvent.setup();
    renderText();
    await user.tab();
    await user.hover(trigger());
    const content = await screen.findByRole('dialog', { name: 'Disengage' });

    await user.keyboard('{Enter}');

    expect(content).toHaveFocus();
  });

  it('closes on Escape after hover and focuses the trigger', async () => {
    renderText();
    await hoverOpen();

    await userEvent.keyboard('{Escape}');

    await expectClosed();
    expect(trigger()).toHaveFocus();
  });

  it('closes with a click outside and returns the focus', async () => {
    const user = userEvent.setup();
    renderText();
    await user.click(trigger());
    await screen.findByRole('dialog');

    await user.click(document.body);

    await expectClosed();
    await waitFor(() => expect(trigger()).toHaveFocus());
  });

  it('leaves the focus on a control that was clicked outside', async () => {
    const user = userEvent.setup();
    renderText();
    await user.click(trigger());
    await screen.findByRole('dialog');

    await user.click(screen.getByRole('textbox', { name: 'Notes' }));

    await expectClosed();
    await wait(20);
    expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveFocus();
  });

  it('carries an icon trigger with a name that also names the content without a title', async () => {
    const user = userEvent.setup();
    const { baseElement } = render(
      <InfoPopover icon={<Star aria-hidden />} label="Versatile">
        Two hands, more damage.
      </InfoPopover>,
    );
    await expectNoAxeViolations(baseElement);

    await user.click(screen.getByRole('button', { name: 'Versatile' }));

    expect(await screen.findByRole('dialog', { name: 'Versatile' })).toHaveTextContent('Two hands, more damage.');
    await expectNoAxeViolations(baseElement);
  });

  it('has no axe violations with a title and a button', async () => {
    const { baseElement } = renderText();

    await userEvent.click(trigger());
    await screen.findByRole('dialog');

    await expectNoAxeViolations(baseElement);
  });
});
