import { LocalTime } from '@js-joda/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { Providers } from '../test/render-app';
import { byArrangement, type RhythmDraft, RhythmKind, toRhythmInput } from './rhythm-draft';
import { RhythmEditor } from './rhythm-editor';

let latest: RhythmDraft = byArrangement;

function Harness() {
  const [value, setValue] = useState<RhythmDraft>(byArrangement);
  latest = value;

  return <RhythmEditor value={value} onChange={setValue} />;
}

function renderEditor() {
  return render(
    <Providers>
      <Harness />
    </Providers>,
  );
}

describe('RhythmEditor', () => {
  it('adds a default slot for a weekly rhythm and more on request', async () => {
    const user = userEvent.setup();
    renderEditor();

    await user.click(await screen.findByRole('radio', { name: 'Weekly' }));

    expect(screen.getAllByRole('group', { name: /Slot/ })).toHaveLength(1);
    expect(await screen.findByText('Every Friday at 07:00 PM')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add another time' }));

    expect(screen.getAllByRole('group', { name: /Slot/ })).toHaveLength(2);
    expect(latest.kind).toBe(RhythmKind.Weekly);
    expect(toRhythmInput(latest).slots).toEqual([
      { day: 'FRIDAY', time: '19:00:00', weeks: [] },
      { day: 'FRIDAY', time: '19:00:00', weeks: [] },
    ]);
  });

  it('picks weeks for a monthly rhythm', async () => {
    const user = userEvent.setup();
    renderEditor();

    await user.click(await screen.findByRole('radio', { name: 'Monthly' }));
    await user.click(screen.getByRole('button', { name: '3rd' }));

    expect(latest.slots[0]?.weeks).toEqual(['FIRST', 'THIRD']);
    expect(latest.slots[0]?.time?.equals(LocalTime.of(19, 0))).toBe(true);
  });

  it('removes a slot and clears all slots by arrangement', async () => {
    const user = userEvent.setup();
    renderEditor();

    await user.click(await screen.findByRole('radio', { name: 'Weekly' }));
    await user.click(screen.getByRole('button', { name: 'Add another time' }));
    await user.click(screen.getAllByRole('button', { name: 'Remove slot' })[0]!);

    expect(latest.slots).toHaveLength(1);

    await user.click(screen.getByRole('radio', { name: 'By arrangement' }));

    expect(latest).toEqual(byArrangement);
  });

  it('has no axe violations', async () => {
    const user = userEvent.setup();
    const { container } = renderEditor();

    await user.click(await screen.findByRole('radio', { name: 'Monthly' }));

    await expectNoAxeViolations(container);
  });
});
