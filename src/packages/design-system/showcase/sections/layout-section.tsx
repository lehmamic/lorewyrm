import { BookOpen, Globe, Info, LayoutDashboard, Swords, Trash2, Users } from 'lucide-react';
import { useState } from 'react';

import { Avatar } from '../../src/components/core/avatar';
import { Button } from '../../src/components/core/button';
import { ButtonVariant } from '../../src/components/core/button-variant';
import { Logo } from '../../src/components/core/logo';
import { LogoSize } from '../../src/components/core/logo-size';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../src/components/data-display/table';
import { Tag } from '../../src/components/data-display/tag';
import { Field } from '../../src/components/forms/field';
import { Input } from '../../src/components/forms/input';
import { Switch } from '../../src/components/forms/switch';
import {
  AppShellActions,
  AppShellBrand,
  AppShellHeader,
  AppShellNav,
  AppShellNavItem,
} from '../../src/components/layout/app-shell';
import { AppShellAside } from '../../src/components/layout/app-shell-aside';
import { ContentArea } from '../../src/components/layout/content-area';
import { ContentWidth } from '../../src/components/layout/content-width';
import {
  ContextBar,
  ContextBarContent,
  ContextBarLabel,
  ContextBarNav,
  ContextBarNavItem,
  ContextBarSubNav,
} from '../../src/components/layout/context-bar';
import { DocumentAside, DocumentLayout, DocumentMain } from '../../src/components/layout/document-layout';
import { Expandable } from '../../src/components/layout/expandable';
import { FilteredGroups } from '../../src/components/layout/filtered-groups';
import {
  SettingRow,
  SettingsLayout,
  SettingsSection,
  SettingsSectionBody,
  SettingsSectionFooter,
  SettingsSectionTone,
} from '../../src/components/layout/settings-layout';
import { ToolPanel, ToolPanelBody, ToolPanelHeader, ToolPanelTitle } from '../../src/components/layout/tool-panel';
import { ToolRail, ToolRailButton } from '../../src/components/layout/tool-rail';
import {
  WorkspaceContent,
  WorkspaceHeader,
  WorkspaceLayout,
  WorkspaceSidebar,
  WorkspaceSubtitle,
} from '../../src/components/layout/workspace-layout';
import { NavItem, NavList } from '../../src/components/navigation/sidebar-nav';
import { Breakpoint } from '../../src/styles/breakpoint';
import { Example, ExampleTitle, Section, SectionTitle } from '../showcase.styled';
import { AsideFrame, Frame, FrameBody, SettingsFrameBody, ToolFrame } from './layout-section.styled';

const areas = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard aria-hidden /> },
  { id: 'worlds', label: 'Worlds', icon: <Globe aria-hidden /> },
  { id: 'campaigns', label: 'Campaigns', icon: <Swords aria-hidden /> },
];

const tools = [
  { label: 'Compendium', icon: <BookOpen aria-hidden /> },
  { label: 'Details', icon: <Info aria-hidden /> },
];

const ranges = [
  { name: 'Phone', from: 0 },
  { name: 'Tablet', from: Breakpoint.Tablet },
  { name: 'Laptop', from: Breakpoint.Laptop },
  { name: 'Large', from: Breakpoint.Large },
];

const chronicle = [1203, 1217, 1231, 1240, 1258, 1266];

const watches = [
  { id: 'dusk', label: 'Dusk watch', content: <p>Two wardens walk the harbour wall.</p> },
  { id: 'dawn', label: 'Dawn watch', content: <p>One shepherd climbs to the horn.</p> },
] as const;

export function LayoutSection() {
  const [area, setArea] = useState('campaigns');
  const [place, setPlace] = useState<string | null>(null);
  const [watch, setWatch] = useState<string | null>(null);
  const [reminder, setReminder] = useState(true);
  const [asideWidth, setAsideWidth] = useState(360);
  const [tool, setTool] = useState<string | null>('Details');

  return (
    <Section id="layout">
      <SectionTitle>Layout</SectionTitle>

      <Example>
        <ExampleTitle>Breakpoints</ExampleTitle>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Range</TableHead>
              <TableHead>From</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ranges.map(({ name, from }) => (
              <TableRow key={name}>
                <TableCell>{name}</TableCell>
                <TableCell>{from} px</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Example>

      <Example>
        <ExampleTitle>Content Area · Full and Form</ExampleTitle>
        <Frame>
          <ContentArea>Lists, tables and work areas fill the main area.</ContentArea>
        </Frame>
        <Frame>
          <ContentArea width={ContentWidth.Form}>A form stays narrow, so its fields are easy to use.</ContentArea>
        </Frame>
      </Example>

      <Example>
        <ExampleTitle>Workspace Layout · List and Detail</ExampleTitle>
        <Frame>
          <WorkspaceLayout>
            <WorkspaceSidebar aria-label="Example list">
              <WorkspaceHeader>
                <strong>NPCs</strong>
                <WorkspaceSubtitle>The Sunken Crown</WorkspaceSubtitle>
              </WorkspaceHeader>
            </WorkspaceSidebar>
            <WorkspaceContent>
              The detail takes the rest of the width and moves below the list on a tablet.
            </WorkspaceContent>
          </WorkspaceLayout>
        </Frame>
      </Example>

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
              <ContextBarContent>
                {area === 'worlds' ? 'Eldoria' : 'The Sunken Crown'}
                <ContextBarNav label="Modes">
                  <ContextBarNavItem href="#layout" icon={<LayoutDashboard aria-hidden />}>
                    Overview
                  </ContextBarNavItem>
                  <ContextBarNavItem href="#layout" icon={<BookOpen aria-hidden />}>
                    Articles
                  </ContextBarNavItem>
                  <ContextBarNavItem href="#layout" icon={<Users aria-hidden />} aria-current="true">
                    Members
                  </ContextBarNavItem>
                </ContextBarNav>
              </ContextBarContent>
            </ContextBar>
          )}
          {area === 'campaigns' && (
            <ContextBarSubNav label="Members">
              <ContextBarNavItem href="#layout" active>
                Players
              </ContextBarNavItem>
              <ContextBarNavItem href="#layout">Invitations</ContextBarNavItem>
            </ContextBarSubNav>
          )}
          <FrameBody>Page content</FrameBody>
        </Frame>
      </Example>

      <Example>
        <ExampleTitle>App Shell · Aside</ExampleTitle>
        <AsideFrame>
          <FrameBody>Page content</FrameBody>
          <AppShellAside
            label="Example panel"
            resizeLabel="Width of the example panel"
            width={asideWidth}
            minWidth={280}
            maxWidth={480}
            onWidthChange={setAsideWidth}
          >
            <FrameBody>Drag the left edge or use the arrow keys.</FrameBody>
          </AppShellAside>
        </AsideFrame>
      </Example>

      <Example>
        <ExampleTitle>App Shell · Tool Panel and Tool Rail</ExampleTitle>
        <AsideFrame>
          <FrameBody>Page content</FrameBody>
          <ToolFrame>
            {tool && (
              <ToolPanel>
                <ToolPanelHeader closeLabel="Close" onClose={() => setTool(null)}>
                  <ToolPanelTitle>{tool}</ToolPanelTitle>
                </ToolPanelHeader>
                <ToolPanelBody>Click the icon of the open tool to close it.</ToolPanelBody>
              </ToolPanel>
            )}
            <ToolRail label="Example tools">
              {tools.map(({ label, icon }) => (
                <ToolRailButton
                  key={label}
                  label={label}
                  icon={icon}
                  active={tool === label}
                  aria-expanded={tool === label}
                  onClick={() => setTool(tool === label ? null : label)}
                />
              ))}
            </ToolRail>
          </ToolFrame>
        </AsideFrame>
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

      <Example>
        <ExampleTitle>Settings Section · Form and Danger Zone</ExampleTitle>
        <Frame>
          <SettingsFrameBody>
            <SettingsSection title="General" description="Name and pitch of the world.">
              <SettingsSectionBody>
                <Field label="Name" required>
                  <Input defaultValue="Eldoria" />
                </Field>
                <Field label="Pitch" description="One sentence for the world list.">
                  <Input defaultValue="A drowned empire beneath a sky of ash." />
                </Field>
              </SettingsSectionBody>
              <SettingsSectionFooter hint="Visible to all players of its campaigns.">
                <Button variant={ButtonVariant.Primary}>Save</Button>
              </SettingsSectionFooter>
            </SettingsSection>
            <SettingsSection title="Danger zone" tone={SettingsSectionTone.Danger}>
              <SettingRow label="Delete this world" hint="Removes the world. You can undo it right after.">
                <Button variant={ButtonVariant.Destructive} iconStart={<Trash2 aria-hidden />}>
                  Delete world
                </Button>
              </SettingRow>
            </SettingsSection>
          </SettingsFrameBody>
        </Frame>
      </Example>
      <Example>
        <ExampleTitle>Expandable · Long Text</ExampleTitle>
        <Expandable moreLabel="Show more" lessLabel="Show less">
          {chronicle.map((year) => (
            <p key={year}>In the year {year}, the Lantern council added another lamp to the harbour wall.</p>
          ))}
        </Expandable>
      </Example>
      <Example>
        <ExampleTitle>Expandable · A Number of Lines</ExampleTitle>
        <Expandable
          lines={2}
          moreLabel="More"
          lessLabel="Less"
          moreName="More notes on the chronicle"
          lessName="Less notes on the chronicle"
        >
          {chronicle.map((year) => `In the year ${year}, another lamp was added to the harbour wall. `)}
        </Expandable>
      </Example>
      <Example>
        <ExampleTitle>Filtered Groups · One Filter per Group</ExampleTitle>
        <FilteredGroups
          groups={[
            { id: 'harbour', label: 'Harbour', content: <p>The lamp on the harbour wall burns all night.</p> },
            { id: 'hills', label: 'Hills', content: <p>The shepherds keep a horn by the door.</p> },
          ]}
          value={place}
          onValueChange={setPlace}
          allLabel="All"
          filterLabel="Filter places"
          headingLevel={4}
        />
      </Example>
      <Example>
        <ExampleTitle>Filtered Groups · Aside and Further Filters</ExampleTitle>
        <FilteredGroups
          groups={[
            { ...watches[0], aside: <Tag>2 lamps left</Tag> },
            { ...watches[1], aside: <Tag>1 horn left</Tag> },
          ]}
          filters={[{ id: 'night', label: 'Night only', groups: [watches[0]] }]}
          value={watch}
          onValueChange={setWatch}
          allLabel="All"
          filterLabel="Filter watches"
          headingLevel={4}
        />
      </Example>
      <Example>
        <ExampleTitle>Document Layout · Content and Metadata</ExampleTitle>
        <Frame>
          <SettingsFrameBody>
            <DocumentLayout>
              <DocumentMain>
                <strong>Vesperhold</strong>
                <span>A harbour town at the mouth of the Grey River, ruled by the Lantern council.</span>
              </DocumentMain>
              <DocumentAside label="Details" isSticky={false}>
                <span>Category: Settlement</span>
                <span>Belongs to: Sword Coast</span>
              </DocumentAside>
            </DocumentLayout>
          </SettingsFrameBody>
        </Frame>
      </Example>
    </Section>
  );
}
