import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { Providers } from '../test/render-app';
import { MonsterStatblock } from './monster-statblock';
import { SpellCard } from './spell-card';

describe('MonsterStatblock', () => {
  it('shows facts, abilities and text', async () => {
    const { container } = render(
      <Providers>
        <MonsterStatblock
          subtitle="Small Beast"
          facts={[{ label: 'AC', value: '11' }]}
          badges={[{ id: 'legendary', label: 'Legendary' }]}
          abilities={[{ key: 'dex', score: 8, modifier: -1, save: 2 }]}
        >
          <p>Bite</p>
        </MonsterStatblock>
      </Providers>,
    );

    const abilities = within(await screen.findByRole('list', { name: 'Abilities' }));
    expect(abilities.getByText('Dex')).toBeInTheDocument();
    expect(abilities.getByText('8 (\u22121)')).toBeInTheDocument();
    expect(abilities.getByText('Save +2')).toBeInTheDocument();
    expect(screen.getByText('Legendary')).toBeInTheDocument();
    expect(screen.getByText('Small Beast')).toBeInTheDocument();
    expect(screen.getByText('AC').nextElementSibling).toHaveTextContent('11');
    expect(screen.getByText('Bite')).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});

describe('SpellCard', () => {
  it('shows its badges', async () => {
    const { container } = render(
      <Providers>
        <SpellCard
          facts={[{ label: 'Range', value: '60 ft' }]}
          badges={[
            { id: 'concentration', label: 'Concentration' },
            { id: 'ritual', label: 'Ritual' },
          ]}
        />
      </Providers>,
    );

    expect(await screen.findByText('Concentration')).toBeInTheDocument();
    expect(screen.getByText('Ritual')).toBeInTheDocument();
    expect(screen.getByText('Range').nextElementSibling).toHaveTextContent('60 ft');
    await expectNoAxeViolations(container);
  });
});
