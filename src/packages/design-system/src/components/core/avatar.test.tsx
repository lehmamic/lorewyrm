import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Avatar, AvatarGroup, initialsOf, toneOf } from './avatar';
import { AvatarSize } from './avatar-size';

describe('Avatar', () => {
  it('builds initials from the name', () => {
    expect(initialsOf('Mira Stonehand')).toBe('MS');
    expect(initialsOf('Gandalf')).toBe('GA');
    expect(initialsOf('  ')).toBe('');
  });

  it('picks the same tone for the same name', () => {
    expect(toneOf('Mira')).toBe(toneOf('Mira'));
  });

  it('shows initials visually and the name for screen readers', () => {
    render(<Avatar name="Mira Stonehand" />);

    expect(screen.getByText('MS')).toHaveAttribute('aria-hidden');
    expect(screen.getByText('Mira Stonehand')).toBeInTheDocument();
  });

  it('is hidden from assistive technology with an empty alt', () => {
    render(<Avatar name="Mira Stonehand" alt="" />);

    expect(screen.queryByText('Mira Stonehand')).not.toBeInTheDocument();
  });

  it('shows initials in the largest size too', () => {
    render(<Avatar name="Mira Stonehand" size={AvatarSize.ExtraLarge} />);

    expect(screen.getByText('MS')).toBeInTheDocument();
  });

  it('collapses avatars beyond max into an overflow count', async () => {
    const { container } = render(
      <AvatarGroup max={2} overflowLabel={(count) => `${count} more players`}>
        <Avatar name="Ana" />
        <Avatar name="Ben" />
        <Avatar name="Cid" />
        <Avatar name="Dee" />
      </AvatarGroup>,
    );

    expect(screen.getByText('+2')).toBeInTheDocument();
    expect(screen.getByText('2 more players')).toBeInTheDocument();
    expect(screen.queryByText('Cid')).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});
