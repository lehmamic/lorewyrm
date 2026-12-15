import { Globe, LayoutDashboard, Swords } from 'lucide-react';
import { useState } from 'react';

import { Avatar } from '../../src/components/core/avatar';
import { Logo } from '../../src/components/core/logo';
import { LogoSize } from '../../src/components/core/logo-size';
import { Switch } from '../../src/components/forms/switch';
import {
  AppShellActions,
  AppShellBrand,
  AppShellHeader,
  AppShellNav,
  AppShellNavItem,
} from '../../src/components/layout/app-shell';
import { ContextBar, ContextBarContent, ContextBarLabel } from '../../src/components/layout/context-bar';
import { SettingRow, SettingsLayout, SettingsSection } from '../../src/components/layout/settings-layout';
import { NavItem, NavList } from '../../src/components/navigation/sidebar-nav';
import { Example, ExampleTitle, Section, SectionTitle } from '../showcase.styled';
import { Frame, FrameBody } from './layout-section.styled';

const areas = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard aria-hidden /> },
  { id: 'campaigns', label: 'Campaigns', icon: <Swords aria-hidden /> },
  { id: 'worlds', label: 'Worldbuilding', icon: <Globe aria-hidden /> },
];

export function LayoutSection() {
  const [area, setArea] = useState('campaigns');
  const [reminder, setReminder] = useState(true);

  return (
    <Section id="layout">
      <SectionTitle>Layout</SectionTitle>

      <Example>
        <ExampleTitle>App Shell · Header and Context Bar</ExampleTitle>
        <Frame>
          <AppShellHeader>
            <AppShellBrand>
              <Logo size={LogoSize.Small} />
            </AppShellBrand>
            <AppShellNav label="Areas">
              {areas.map((item) => (
                <AppShellNavItem
                  key={item.id}
                  href={`#${item.id}`}
                  icon={item.icon}
                  active={area === item.id}
                  onClick={(event) => {
                    event.preventDefault();
                    setArea(item.id);
                  }}
                >
                  {item.label}
                </AppShellNavItem>
              ))}
            </AppShellNav>
            <AppShellActions>
              <Avatar name="Mira Stone" />
            </AppShellActions>
          </AppShellHeader>
          {area !== 'dashboard' && (
            <ContextBar label="Context">
              <ContextBarLabel>{area === 'worlds' ? 'World' : 'Campaign'}</ContextBarLabel>
              <ContextBarContent>{area === 'worlds' ? 'Eldoria' : 'The Sunken Crown'}</ContextBarContent>
            </ContextBar>
          )}
          <FrameBody>Page content</FrameBody>
        </Frame>
      </Example>

      <Example>
        <ExampleTitle>Settings Layout</ExampleTitle>
        <Frame>
          <SettingsLayout
            navigation={
              <NavList label="Settings sections">
                <NavItem href="#layout" active>
                  Profile
                </NavItem>
                <NavItem href="#layout">Notifications</NavItem>
              </NavList>
            }
          >
            <SettingsSection title="Notifications" description="Stored on this device.">
              <SettingRow label="Session reminder" hint="Email one day before a session" labelId="showcase-reminder">
                <Switch aria-labelledby="showcase-reminder" checked={reminder} onCheckedChange={setReminder} />
              </SettingRow>
              <SettingRow label="Email">mira@example.com</SettingRow>
            </SettingsSection>
          </SettingsLayout>
        </Frame>
      </Example>
    </Section>
  );
}
