import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { Puzzle } from 'lucide-react';
import { graphql, useFragment } from 'react-relay';

import {
  EmptyState,
  SettingsSection,
  SettingsSectionBody,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Text,
  TextColor,
  TextSize,
  VisuallyHidden,
} from '@lorewyrm/design-system';

import { DeleteAllUnusedFooter, DeleteUnusedCell } from '../../compendium-cleanup/delete-unused';
import { useDeleteRulePluginVersionsMutation } from '../../compendium-cleanup/use-delete-rule-plugin-versions-mutation';
import { useSupersededReason } from '../../extensions/use-superseded-reason';
import { useDateFormat } from '../../i18n/format-date';
import { useLocale } from '../../i18n/locale-provider';
import { parseInstant } from '../../relay/scalars';
import type { adminCleanupPlugins$data, adminCleanupPlugins$key } from './__generated__/adminCleanupPlugins.graphql';
import { useCleanup } from './use-cleanup';

type PluginVersion = adminCleanupPlugins$data[number];

export function AdminCleanupPlugins({ versions: versionsKey }: { versions: adminCleanupPlugins$key }) {
  const versions = useFragment(
    graphql`
      fragment adminCleanupPlugins on RulePluginVersion @relay(plural: true) {
        pluginId
        ruleSystemName
        version
        installedAt
        campaigns
        use
        superseded
        keptForStudio
      }
    `,
    versionsKey,
  );
  const { t } = useLingui();
  const { locale } = useLocale();
  const { formatInstant } = useDateFormat();
  const deletion = useDeleteRulePluginVersionsMutation();
  const cleanUp = useCleanup();
  const supersededReason = useSupersededReason();
  const unused = versions.filter(({ use, superseded }) => use === 'NONE' && superseded !== 'KEPT_FOR_STUDIO');
  const nameOf = ({ ruleSystemName, version }: PluginVersion) => `${ruleSystemName} ${version}`;
  const reasons: Record<string, string> = {
    CHARACTERS: t`Characters play by it, and no newer version can take over.`,
    COMPENDIUM: t`Content packs need it, and no other version can take over.`,
  };

  const deleteVersions = (deleted: readonly PluginVersion[]) => {
    const [first] = deleted;
    const name = first && nameOf(first);
    return cleanUp(
      async () =>
        (await deletion.execute({ ids: deleted.map(({ pluginId }) => pluginId) })).deleteRulePluginVersions
          .cleanupResult,
      (count) =>
        deleted.length === 1
          ? t`Deleted ${name}`
          : plural(count, { one: 'Deleted # version', other: 'Deleted # versions' }),
    );
  };

  return (
    <SettingsSection
      title={t`Versions of rule systems`}
      description={t`A version can go when no campaign stands on its major version any more, or when a higher version of the same major replaces it. Replaced versions go by themselves as soon as nothing needs them. Deleted campaigns count as long as they can be restored. Its number and checksum are kept, so nobody can install other content under the same number.`}
    >
      {versions.length === 0 ? (
        <SettingsSectionBody>
          <EmptyState
            icon={<Puzzle />}
            title={t`No version installed`}
            description={t`A version appears here when a rule plugin is uploaded to the server.`}
          />
        </SettingsSectionBody>
      ) : (
        <Table aria-label={t`Versions of rule systems`}>
          <TableHeader>
            <TableRow>
              <TableHead>{t`Name`}</TableHead>
              <TableHead numeric>{t`Campaigns`}</TableHead>
              <TableHead>
                <VisuallyHidden>{t`Actions`}</VisuallyHidden>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {versions.map((version) => {
              const date = formatInstant(parseInstant(version.installedAt));

              return (
                <TableRow key={version.pluginId}>
                  <TableCell>
                    {nameOf(version)}
                    <Text size={TextSize.Small} color={TextColor.Muted}>
                      {[t`Installed ${date}`, reasons[version.use], supersededReason(version)]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </TableCell>
                  <TableCell numeric>{version.campaigns.toLocaleString(locale)}</TableCell>
                  <TableCell>
                    <DeleteUnusedCell
                      name={nameOf(version)}
                      isUsed={version.use !== 'NONE'}
                      onDelete={() => deleteVersions([version])}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      <DeleteAllUnusedFooter
        count={unused.length}
        label={t`Delete all unused versions`}
        onDelete={() => deleteVersions(unused)}
      />
    </SettingsSection>
  );
}
