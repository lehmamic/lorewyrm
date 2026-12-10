import { styled } from 'next-yak';

export const SettingsLayoutRoot = styled.div`
  display: grid;
  grid-template-columns: var(--layout-settings-nav-width) minmax(0, 1fr);
  gap: var(--space-8);
  max-width: var(--layout-content-max);
  padding: var(--layout-page-padding-y) var(--layout-page-padding-x);

  @media (max-width: 820px) {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-5);
    padding: var(--space-5) var(--space-4);
  }
`;

export const SettingsLayoutAside = styled.aside`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
`;

export const SettingsLayoutBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  min-width: 0;
`;

export const SettingsSectionRoot = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
`;

export const SettingsSectionHeader = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
`;

export const SettingsSectionTitle = styled.h2`
  margin: 0;
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-semibold);
  letter-spacing: var(--tracking-tight);
`;

export const SettingsSectionDescription = styled.p`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-sm);
`;

export const SettingsSectionCard = styled.div`
  display: flex;
  flex-direction: column;
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);

  & > * + * {
    border-top: var(--border-width) solid var(--border);
  }
`;

export const SettingRowRoot = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  min-width: 0;
  padding: var(--space-3-5) var(--space-4);

  @media (max-width: 560px) {
    flex-direction: column;
    align-items: stretch;
  }
`;

export const SettingRowText = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-0-5);
  min-width: 0;
`;

export const SettingRowLabel = styled.span`
  color: var(--text);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
`;

export const SettingRowHint = styled.span`
  color: var(--muted);
  font-size: var(--font-size-xs);
`;

export const SettingRowControl = styled.div`
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-2);
`;
