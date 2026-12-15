import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Switch } from '../forms/switch';
import { NavItem, NavList } from '../navigation/sidebar-nav';
import { SettingRow, SettingsLayout, SettingsSection } from './settings-layout';

function Example() {
  return (
    <SettingsLayout
      navigation={
        <NavList label="Settings">
          <NavItem href="#profile" active>
            Profile
          </NavItem>
        </NavList>
      }
    >
      <SettingsSection title="Notifications" description="Stored on this device">
        <SettingRow label="Session reminder" hint="One day before" labelId="reminder-label">
          <Switch aria-labelledby="reminder-label" />
        </SettingRow>
        <SettingRow label="Email">dm@example.com</SettingRow>
      </SettingsSection>
    </SettingsLayout>
  );
}

describe('SettingsLayout', () => {
  it('renders navigation and a labelled section', () => {
    render(<Example />);

    expect(screen.getByRole('navigation', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Notifications' })).toHaveTextContent('Stored on this device');
    expect(screen.getByRole('heading', { level: 2, name: 'Notifications' })).toBeInTheDocument();
  });

  it('names the control through the row label', () => {
    render(<Example />);

    expect(screen.getByRole('switch', { name: 'Session reminder' })).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(<Example />);

    await expectNoAxeViolations(container);
  });
});
