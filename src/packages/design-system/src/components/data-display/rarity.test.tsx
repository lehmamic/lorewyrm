import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { RarityBadge } from './rarity-badge';
import { RarityLevel } from './rarity-level';
import { RarityName } from './rarity-name';

describe('RarityBadge and RarityName', () => {
  it('show their text for every level without axe violations', async () => {
    const levels = Object.values(RarityLevel);
    const { container } = render(
      <>
        {levels.map((level) => (
          <p key={level}>
            <a href="#item">
              <RarityName level={level}>{`Item ${level}`}</RarityName>
            </a>
            <RarityBadge level={level}>{`Level ${level}`}</RarityBadge>
          </p>
        ))}
      </>,
    );

    expect(levels).toEqual([1, 2, 3, 4, 5, 6]);
    for (const level of levels) {
      expect(screen.getByRole('link', { name: `Item ${level}` })).toBeInTheDocument();
      expect(screen.getByText(`Level ${level}`)).toBeInTheDocument();
    }
    await expectNoAxeViolations(container);
  });
});
