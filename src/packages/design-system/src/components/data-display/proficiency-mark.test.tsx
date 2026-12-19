import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { ProficiencyLevel } from './proficiency-level';
import { ProficiencyMark } from './proficiency-mark';

describe('ProficiencyMark', () => {
  it.each(Object.values(ProficiencyLevel))('says %s in words, not only by its shape', async (level) => {
    const { container } = render(<ProficiencyMark level={level} label={`Level ${level}`} />);

    expect(screen.getByText(`Level ${level}`)).toBeInTheDocument();
    expect(container.querySelector(`[data-level="${level}"]`)).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});
