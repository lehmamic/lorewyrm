import { styled } from 'next-yak';

import { viewport } from '../src/styles/breakpoint';

export const Layout = styled.div`
  display: grid;
  grid-template-columns: var(--layout-sidebar-width) minmax(0, 1fr);
  min-height: 100vh;

  @media ${viewport.belowLaptop} {
    grid-template-columns: minmax(0, 1fr);
  }
`;

export const Sidebar = styled.nav`
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-0-5);
  height: 100vh;
  padding: var(--space-3-5) var(--space-2-5);
  overflow: auto;
  border-right: var(--border-width) solid var(--border);
  background: var(--surface);

  @media ${viewport.belowLaptop} {
    display: none;
  }
`;

export const SidebarTitle = styled.div`
  padding: var(--space-1) var(--space-2-5) var(--space-3);
  font-weight: var(--font-weight-bold);
`;

export const SidebarLink = styled.a`
  padding: var(--space-1-5) var(--space-2-5);
  border-radius: var(--radius-sm);
  color: var(--text-2);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  text-decoration: none;
  transition: var(--transition-colors);

  &:hover {
    background: var(--hover);
    color: var(--text);
  }
`;

export const Main = styled.main`
  container: main / inline-size;
  display: flex;
  flex-direction: column;
  gap: var(--space-12);
  max-width: 1100px;
  padding: var(--layout-page-padding-y) var(--layout-page-padding-x) var(--space-16);

  @media ${viewport.belowLaptop} {
    padding: var(--space-5) var(--space-4) var(--space-12);
  }
`;

export const Header = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
`;

export const PageTitle = styled.h1`
  margin: 0;
  font-size: var(--font-size-2xl);
  letter-spacing: var(--tracking-tight);
`;

export const Section = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  scroll-margin-top: var(--space-6);
`;

export const SectionTitle = styled.h2`
  margin: 0;
  padding-bottom: var(--space-2);
  border-bottom: var(--border-width) solid var(--border);
  font-size: var(--font-size-xl);
  letter-spacing: var(--tracking-tight);
`;

export const Example = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2-5);
`;

export const ExampleTitle = styled.h3`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-semibold);
  letter-spacing: var(--tracking-wide);
  text-transform: uppercase;
`;

export const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2-5);
`;

export const Stack = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  max-width: 420px;
`;

export const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: var(--space-4);
`;

export const NarrowCards = styled.div`
  display: grid;
  grid-auto-rows: 1fr;
  grid-template-columns: repeat(3, calc(var(--space-12) * 2.75));
  gap: var(--space-2);
`;
