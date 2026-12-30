import { useLingui } from '@lingui/react/macro';
import { Package, Puzzle } from 'lucide-react';
import { Link, useParams } from 'react-router';

import {
  Button,
  EmptyState,
  SettingsSection,
  SettingsSectionBody,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowAction,
  Text,
  TextColor,
  TextSize,
} from '@lorewyrm/design-system';

import { ContentPackStatus } from '../../extensions/content-pack-status';
import { Facts } from '../../extensions/facts';
import { PluginVersionBadge } from '../../extensions/plugin-status-badge';
import { type ContentPack, type RulePlugin, useExtensions } from '../../extensions/use-extensions';
import { useLanguageNames } from '../../extensions/use-language-names';
import { useSupersededReason } from '../../extensions/use-superseded-reason';
import { useDateFormat } from '../../i18n/format-date';
import { useLocale } from '../../i18n/locale-provider';
import { parseInstant } from '../../relay/scalars';
import { adminContentPackPath, adminExtensionsPath } from '../../routing/app-path';
import { TextLink } from '../../routing/text-link.styled';
import { PageQueryBoundary } from '../page-query-boundary';

function VersionTable({ versions }: { versions: RulePlugin['versions'] }) {
  const { t } = useLingui();
  const languageNames = useLanguageNames();
  const { formatInstant } = useDateFormat();
  const supersededReason = useSupersededReason();

  return (
    <SettingsSection title={t`Installed versions`}>
      <Table aria-label={t`Installed versions`}>
        <TableHeader>
          <TableRow>
            <TableHead>{t`Version`}</TableHead>
            <TableHead>{t`API version`}</TableHead>
            <TableHead>{t`Languages`}</TableHead>
            <TableHead>{t`License`}</TableHead>
            <TableHead>{t({ message: `Installed`, context: `date of the installation` })}</TableHead>
            <TableHead>{t`Status`}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {versions.map((version) => {
            const reason = supersededReason(version);

            return (
              <TableRow key={version.pluginId}>
                <TableCell>{version.version}</TableCell>
                <TableCell>{version.api}</TableCell>
                <TableCell>{languageNames(version.languages)}</TableCell>
                <TableCell>{version.license}</TableCell>
                <TableCell>{formatInstant(parseInstant(version.installedAt))}</TableCell>
                <TableCell>
                  <PluginVersionBadge version={version.version} isActive={version.isActive} />
                  {reason && (
                    <Text size={TextSize.Small} color={TextColor.Muted}>
                      {reason}
                    </Text>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </SettingsSection>
  );
}

type PackSectionProps = { title: string; emptyTitle: string; packs: readonly ContentPack[] };

function PackSection({ title, emptyTitle, packs }: PackSectionProps) {
  const { t } = useLingui();
  const { locale } = useLocale();

  return (
    <SettingsSection title={title}>
      {packs.length === 0 ? (
        <SettingsSectionBody>
          <EmptyState icon={<Package />} title={emptyTitle} />
        </SettingsSectionBody>
      ) : (
        <Table aria-label={title}>
          <TableHeader>
            <TableRow>
              <TableHead>{t`Name`}</TableHead>
              <TableHead>{t`Version`}</TableHead>
              <TableHead numeric>{t`Entries`}</TableHead>
              <TableHead>{t`Status`}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {packs.map((pack) => (
              <TableRow key={pack.id} interactive>
                <TableCell>
                  <TableRowAction asChild>
                    <Link to={adminContentPackPath(pack.packId)}>{pack.packId}</Link>
                  </TableRowAction>
                </TableCell>
                <TableCell>{pack.version}</TableCell>
                <TableCell numeric>{pack.entryCount.toLocaleString(locale)}</TableCell>
                <TableCell>
                  <ContentPackStatus pack={pack} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </SettingsSection>
  );
}

function PluginDetail({ systemId }: { systemId: string }) {
  const { t } = useLingui();
  const languageNames = useLanguageNames();
  const { formatInstant } = useDateFormat();
  const { plugins, packs } = useExtensions();
  const plugin = plugins.find((candidate) => candidate.systemId === systemId);

  if (!plugin) {
    return (
      <EmptyState
        icon={<Puzzle />}
        title={t`This plugin is not installed`}
        action={
          <Button asChild>
            <Link to={adminExtensionsPath}>{t`Back to the extensions`}</Link>
          </Button>
        }
      />
    );
  }

  const { name, versions, current } = plugin;
  const ofSystem = packs.filter((pack) => pack.systemId === systemId);

  return (
    <>
      <SettingsSection title={name} description={<TextLink to={adminExtensionsPath}>{t`All extensions`}</TextLink>}>
        <SettingsSectionBody>
          <Facts
            facts={[
              { term: t`Version`, details: current.version },
              { term: t`API version`, details: current.api },
              { term: t`Languages`, details: languageNames(current.languages) },
              { term: t`License`, details: current.license },
              {
                term: t({ message: `Installed`, context: `date of the installation` }),
                details: formatInstant(parseInstant(current.installedAt)),
              },
            ]}
          />
        </SettingsSectionBody>
      </SettingsSection>
      <VersionTable versions={versions} />
      <PackSection
        title={t`Packs that came with it`}
        emptyTitle={t`This plugin brings no content pack`}
        packs={ofSystem.filter((pack) => pack.isFromPlugin)}
      />
      <PackSection
        title={t`Packs that depend on it`}
        emptyTitle={t`No content pack depends on this plugin`}
        packs={ofSystem.filter((pack) => !pack.isFromPlugin)}
      />
    </>
  );
}

export function AdminPlugin() {
  const { systemId = '' } = useParams();

  return (
    <PageQueryBoundary key={systemId}>
      <PluginDetail systemId={systemId} />
    </PageQueryBoundary>
  );
}
