import { ThemeProvider, ThemeToggle } from '../src';
import { CoreSection } from './sections/core-section';
import { DataDisplaySection } from './sections/data-display-section';
import { DateTimeSection } from './sections/date-time-section';
import { FeedbackSection } from './sections/feedback-section';
import { FormsSection } from './sections/forms-section';
import { LayoutSection } from './sections/layout-section';
import { NavigationSection } from './sections/navigation-section';
import { OverlaysSection } from './sections/overlays-section';
import { PrintSection } from './sections/print-section';
import { ThemeSection } from './sections/theme-section';
import { TokensSection } from './sections/tokens-section';
import { Header, Layout, Main, PageTitle, Sidebar, SidebarLink, SidebarTitle } from './showcase.styled';

const sections = [
  { id: 'tokens', title: 'Tokens' },
  { id: 'theme', title: 'Theme Scope' },
  { id: 'core', title: 'Core' },
  { id: 'forms', title: 'Forms' },
  { id: 'date-time', title: 'Date & Time' },
  { id: 'overlays', title: 'Overlays' },
  { id: 'layout', title: 'Layout' },
  { id: 'navigation', title: 'Navigation' },
  { id: 'feedback', title: 'Feedback' },
  { id: 'data-display', title: 'Data Display' },
  { id: 'print', title: 'Print' },
];

export function App() {
  return (
    <ThemeProvider storageKey="dm-tool-showcase-theme">
      <Layout>
        <Sidebar aria-label="Sections">
          <SidebarTitle translate="no">DM Tool Design System</SidebarTitle>
          {sections.map((section) => (
            <SidebarLink key={section.id} href={`#${section.id}`}>
              {section.title}
            </SidebarLink>
          ))}
        </Sidebar>
        <Main>
          <Header>
            <PageTitle>Design System</PageTitle>
            <ThemeToggle darkLabel="Switch to Dark Mode" lightLabel="Switch to Light Mode" />
          </Header>
          <TokensSection />
          <ThemeSection />
          <CoreSection />
          <FormsSection />
          <DateTimeSection />
          <OverlaysSection />
          <LayoutSection />
          <NavigationSection />
          <FeedbackSection />
          <DataDisplaySection />
          <PrintSection />
        </Main>
      </Layout>
    </ThemeProvider>
  );
}
