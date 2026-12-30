import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { Blocks, Package, Puzzle } from 'lucide-react';
import { Link } from 'react-router';

import {
  EmptyState,
  Field,
  SegmentedControl,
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
  VisuallyHidden,
} from '@lorewyrm/design-system';

import { AboveRowAction } from '../../extensions/above-row-action.styled';
import { ContentPackRetirement } from '../../extensions/content-pack-retirement';
import { ContentPackStatus } from '../../extensions/content-pack-status';
import { PluginStatusBadge } from '../../extensions/plugin-status-badge';
import { RequiredPlugin } from '../../extensions/required-plugin';
import { type ContentPack, type RulePlugin, useExtensions } from '../../extensions/use-extensions';
import { useSupersededReason } from '../../extensions/use-superseded-reason';
import { adminContentPackPath, adminPluginPath } from '../../routing/app-path';
import { choiceParameter, type UrlSchema, useUrlState } from '../../routing/url-state';
import { PageQueryBoundary } from '../page-query-boundary';
import { ExtensionKindLabel } from './admin-extensions.styled';

const KindFilter = {
  All: 'all' as KindFilter,
  Plugins: 'plugins' as KindFilter,
  Packs: 'packs' as KindFilter,
};
type KindFilter = 'all' | 'plugins' | 'packs';

const kindSchema: UrlSchema<{ kind: KindFilter }> = {
  kind: choiceParameter('kind', Object.values(KindFilter), KindFilter.All),
};

function PluginRow({ plugin }: { plugin: RulePlugin }) {
  const { t } = useLingui();
  const { systemId, name, versions, current, isActive } = plugin;
  const supersededReason = useSupersededReason();
  const others = versions.filter((version) => version !== current);
  const more = others.length;
  const reason = more === 1 && others[0] ? supersededReason(others[0]) : undefined;

  return (
    <TableRow interactive>
      <TableCell>
        <TableRowAction asChild>
          <Link to={adminPluginPath(systemId)}>{name}</Link>
        </TableRowAction>
      </TableCell>
      <TableCell>
        <ExtensionKindLabel>
          <Puzzle aria-hidden />
          {t`Rule plugin`}
        </ExtensionKindLabel>
      </TableCell>
      <TableCell>
        {current.version}
        {more > 0 && (
          <Text size={TextSize.Small} color={TextColor.Muted}>
            {plural(more, { one: '+# more version', other: '+# more versions' })}
          </Text>
        )}
        {reason && (
          <Text size={TextSize.Small} color={TextColor.Muted}>
            {reason}
          </Text>
        )}
      </TableCell>
      <TableCell>
        <PluginStatusBadge isActive={isActive} />
      </TableCell>
      <TableCell>
        <span aria-hidden>–</span>
        <VisuallyHidden>{t`Requires nothing`}</VisuallyHidden>
      </TableCell>
      <TableCell />
    </TableRow>
  );
}

function ContentPackRow({ pack, plugins }: { pack: ContentPack; plugins: readonly RulePlugin[] }) {
  const { t } = useLingui();

  return (
    <TableRow interactive>
      <TableCell>
        <TableRowAction asChild>
          <Link to={adminContentPackPath(pack.packId)}>{pack.packId}</Link>
        </TableRowAction>
      </TableCell>
      <TableCell>
        <ExtensionKindLabel>
          <Package aria-hidden />
          {t`Content pack`}
        </ExtensionKindLabel>
      </TableCell>
      <TableCell>{pack.version}</TableCell>
      <TableCell>
        <ContentPackStatus pack={pack} />
      </TableCell>
      <TableCell>
        <RequiredPlugin pack={pack} plugins={plugins} />
      </TableCell>
      <TableCell>
        <AboveRowAction>
          <ContentPackRetirement pack={pack} />
        </AboveRowAction>
      </TableCell>
    </TableRow>
  );
}

function ExtensionTable({ kind }: { kind: KindFilter }) {
  const { t } = useLingui();
  const { plugins, packs } = useExtensions();
  const shownPlugins = kind === KindFilter.Packs ? [] : plugins;
  const shownPacks = kind === KindFilter.Plugins ? [] : packs;
  const emptyTitles = {
    [KindFilter.All]: t`No extensions`,
    [KindFilter.Plugins]: t`No rule plugins`,
    [KindFilter.Packs]: t`No content packs`,
  };

  if (shownPlugins.length + shownPacks.length === 0) {
    return (
      <SettingsSectionBody>
        <EmptyState
          icon={<Blocks />}
          title={emptyTitles[kind]}
          description={t`An extension appears here when it is uploaded to the server.`}
        />
      </SettingsSectionBody>
    );
  }

  return (
    <Table aria-label={t`Extensions`}>
      <TableHeader>
        <TableRow>
          <TableHead>{t`Name`}</TableHead>
          <TableHead>{t`Type`}</TableHead>
          <TableHead>{t`Version`}</TableHead>
          <TableHead>{t`Status`}</TableHead>
          <TableHead>{t`Requires`}</TableHead>
          <TableHead>
            <VisuallyHidden>{t`Actions`}</VisuallyHidden>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {shownPlugins.map((plugin) => (
          <PluginRow key={plugin.systemId} plugin={plugin} />
        ))}
        {shownPacks.map((pack) => (
          <ContentPackRow key={pack.id} pack={pack} plugins={plugins} />
        ))}
      </TableBody>
    </Table>
  );
}

export function AdminExtensions() {
  const { t } = useLingui();
  const [{ kind }, change] = useUrlState(kindSchema);

  return (
    <SettingsSection
      title={t`Extensions`}
      description={t`Every rule plugin and content pack on this server. Retire a pack that others replace: nothing is deleted, and you can restore it until its content is cleaned up.`}
    >
      <SettingsSectionBody>
        <Field label={t`Show`}>
          <SegmentedControl
            value={kind}
            onValueChange={(value) => change({ kind: value as KindFilter })}
            options={[
              { value: KindFilter.All, label: t`All` },
              { value: KindFilter.Plugins, label: t`Plugins` },
              { value: KindFilter.Packs, label: t`Content packs` },
            ]}
          />
        </Field>
      </SettingsSectionBody>
      <PageQueryBoundary>
        <ExtensionTable kind={kind} />
      </PageQueryBoundary>
    </SettingsSection>
  );
}
