import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Button } from '../core/button';
import { Field } from '../forms/field';
import { Input } from '../forms/input';
import { Switch } from '../forms/switch';
import { NavItem, NavList } from '../navigation/sidebar-nav';
import {
  SettingRow,
  SettingsLayout,
  SettingsSection,
  SettingsSectionBody,
  SettingsSectionFooter,
  SettingsSectionTone,
} from './settings-layout';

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

function FormExample() {
  return (
    <>
      <SettingsSection title="General">
        <SettingsSectionBody>
          <Field label="Name">
            <Input defaultValue="Eldoria" />
          </Field>
        </SettingsSectionBody>
        <SettingsSectionFooter hint="Visible to all players">
          <Button>Save</Button>
        </SettingsSectionFooter>
      </SettingsSection>
      <SettingsSection title="Danger zone" tone={SettingsSectionTone.Danger}>
        <SettingRow label="Delete this world" hint="You can undo it right after.">
          <Button>Delete world</Button>
        </SettingRow>
      </SettingsSection>
    </>
  );
}

describe('SettingsSection with body and footer', () => {
  it('renders the fields, the footer hint and the action', () => {
    render(<FormExample />);

    const general = screen.getByRole('region', { name: 'General' });
    expect(general).toContainElement(screen.getByRole('textbox', { name: 'Name' }));
    expect(general).toHaveTextContent('Visible to all players');
    expect(general).toContainElement(screen.getByRole('button', { name: 'Save' }));
  });

  it('marks the card of a danger section with the danger tone', () => {
    render(<FormExample />);

    const card = screen.getByRole('button', { name: 'Delete world' }).closest('[data-tone]');
    expect(card).toHaveAttribute('data-tone', SettingsSectionTone.Danger);
    expect(screen.getByRole('textbox', { name: 'Name' }).closest('[data-tone]')).toHaveAttribute(
      'data-tone',
      SettingsSectionTone.Default,
    );
  });

  it('has no axe violations', async () => {
    const { container } = render(<FormExample />);

    await expectNoAxeViolations(container);
  });
});
