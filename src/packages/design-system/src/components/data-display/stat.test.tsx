import { render, screen } from '@testing-library/react';
import { Shield } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Stat } from './stat';

describe('Stat', () => {
  it('renders label, value and hint', async () => {
    const { container } = render(<Stat icon={<Shield aria-hidden />} label="Armor Class" value={17} hint="Plate" />);

    expect(screen.getByText('Armor Class')).toBeInTheDocument();
    expect(screen.getByText('17')).toBeInTheDocument();
    expect(screen.getByText('Plate')).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});
