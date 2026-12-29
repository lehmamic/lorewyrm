import { useLingui } from '@lingui/react/macro';
import { ArchiveRestore, Package } from 'lucide-react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import {
  Button,
  ControlSize,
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

import { ContentPackStateBadge } from '../../content-packs/content-pack-state-badge';
import { ContentPackTypeCounts } from '../../content-packs/content-pack-type-counts';
import { RetireContentPackDialog } from '../../content-packs/retire-content-pack-dialog';
import { useRestoreContentPackMutation } from '../../content-packs/use-restore-content-pack-mutation';
import { useRetireContentPackMutation } from '../../content-packs/use-retire-content-pack-mutation';
import { useErrorToast } from '../../feedback/use-error-toast';
import { useUndoToast } from '../../feedback/use-undo-toast';
import { useDateFormat } from '../../i18n/format-date';
import { useLocale } from '../../i18n/locale-provider';
import { parseInstant } from '../../relay/scalars';
import { PageQueryBoundary } from '../page-query-boundary';
import type { adminContentPacksQuery } from './__generated__/adminContentPacksQuery.graphql';

type ContentPack = adminContentPacksQuery['response']['contentPacks'][number];

function ContentPackRow({ pack }: { pack: ContentPack }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { formatInstant } = useDateFormat();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const retirement = useRetireContentPackMutation();
  const restoring = useRestoreContentPackMutation();
  const { id, packId, isFromPlugin, retiredAt, cleanedUpAt } = pack;

  const restore = () => void restoring.execute({ id }).catch(showError);
  const retire = async () => {
    try {
      await retirement.execute({ id });
      showUndo({ title: t`Retired ${packId}`, onUndo: restore });
    } catch (error) {
      showError(error);
    }
  };

  return (
    <TableRow>
      <TableCell>{packId}</TableCell>
      <TableCell>{pack.ruleSystemName}</TableCell>
      <TableCell>{pack.version}</TableCell>
      <TableCell>{pack.sourceNames.join(', ')}</TableCell>
      <TableCell numeric>
        {pack.entryCount.toLocaleString(locale)}
        <ContentPackTypeCounts types={pack.types} />
      </TableCell>
      <TableCell>
        <ContentPackStateBadge isFromPlugin={isFromPlugin} isRetired={retiredAt != null} />
        {retiredAt != null && (
          <Text size={TextSize.Small} color={TextColor.Muted}>
            {formatInstant(parseInstant(retiredAt))}
          </Text>
        )}
      </TableCell>
      <TableCell>
        {cleanedUpAt != null ? (
          <Text size={TextSize.Small} color={TextColor.Muted}>
            {t`Entries were deleted. Upload the pack again to use it.`}
          </Text>
        ) : retiredAt != null ? (
          <Button
            size={ControlSize.Small}
            iconStart={<ArchiveRestore aria-hidden />}
            isLoading={restoring.isProcessing}
            aria-label={t`Restore ${packId}`}
            onClick={restore}
          >
            {t`Restore`}
          </Button>
        ) : (
          !isFromPlugin && (
            <RetireContentPackDialog
              id={id}
              packId={packId}
              isProcessing={retirement.isProcessing}
              onConfirm={() => void retire()}
            />
          )
        )}
      </TableCell>
    </TableRow>
  );
}

function ContentPackTable() {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { contentPacks } = useLazyLoadQuery<adminContentPacksQuery>(
    graphql`
      query adminContentPacksQuery($locale: String!) {
        contentPacks(locale: $locale) {
          id
          packId
          ruleSystemName
          version
          sourceNames
          entryCount
          types {
            type
            count
            typeDefinition
          }
          isFromPlugin
          retiredAt
          cleanedUpAt
        }
      }
    `,
    { locale },
    { fetchPolicy: 'store-and-network' },
  );

  if (contentPacks.length === 0) {
    return (
      <SettingsSectionBody>
        <EmptyState
          icon={<Package />}
          title={t`No content packs`}
          description={t`A content pack appears here when it is uploaded to the server.`}
        />
      </SettingsSectionBody>
    );
  }

  return (
    <Table aria-label={t`Content packs`}>
      <TableHeader>
        <TableRow>
          <TableHead>{t`Pack`}</TableHead>
          <TableHead>{t`Rule system`}</TableHead>
          <TableHead>{t`Version`}</TableHead>
          <TableHead>{t`Sources`}</TableHead>
          <TableHead numeric>{t`Entries`}</TableHead>
          <TableHead>{t`Status`}</TableHead>
          <TableHead>
            <VisuallyHidden>{t`Actions`}</VisuallyHidden>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {contentPacks.map((pack) => (
          <ContentPackRow key={pack.id} pack={pack} />
        ))}
      </TableBody>
    </Table>
  );
}

export function AdminContentPacks() {
  const { t } = useLingui();

  return (
    <SettingsSection
      title={t`Content packs`}
      description={t`Every content pack on this server. Retire one that others replace: nothing is deleted, and you can restore it until its content is cleaned up.`}
    >
      <PageQueryBoundary>
        <ContentPackTable />
      </PageQueryBoundary>
    </SettingsSection>
  );
}
