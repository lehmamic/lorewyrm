import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { Image } from 'lucide-react';
import { graphql, useFragment } from 'react-relay';

import {
  ButtonVariant,
  ControlSize,
  EmptyState,
  SettingRow,
  SettingsSection,
  SettingsSectionBody,
} from '@lorewyrm/design-system';

import { DeleteButton } from '../../compendium-cleanup/delete-unused';
import { useDeleteOrphanedImagesMutation } from '../../compendium-cleanup/use-delete-orphaned-images-mutation';
import { formatBytes } from '../../i18n/format-bytes';
import { useLocale } from '../../i18n/locale-provider';
import type { adminCleanupImages$key } from './__generated__/adminCleanupImages.graphql';
import { useCleanup } from './use-cleanup';

export function AdminCleanupImages({ images }: { images: adminCleanupImages$key }) {
  const { count, bytes } = useFragment(
    graphql`
      fragment adminCleanupImages on OrphanedImages {
        count
        bytes
      }
    `,
    images,
  );
  const { t } = useLingui();
  const { locale } = useLocale();
  const deletion = useDeleteOrphanedImagesMutation();
  const cleanUp = useCleanup();
  const size = formatBytes(Number(bytes), locale);

  const deleteAll = () =>
    cleanUp(
      async () => (await deletion.execute({})).deleteOrphanedImages.cleanupResult,
      (deleted) => plural(deleted, { one: 'Deleted # image', other: 'Deleted # images' }),
    );

  return (
    <SettingsSection
      title={t`Unused images`}
      description={t`Images that no world, campaign, character, entry or book shows any more. An upload counts after one day, because its form may still be open.`}
    >
      {count === 0 ? (
        <SettingsSectionBody>
          <EmptyState
            icon={<Image />}
            title={t`No unused image`}
            description={t`An image appears here when another one takes its place or its owner is deleted.`}
          />
        </SettingsSectionBody>
      ) : (
        <SettingRow label={plural(count, { one: '# image', other: '# images' })} hint={t`${size} of storage`}>
          <DeleteButton size={ControlSize.Small} variant={ButtonVariant.Destructive} onDelete={deleteAll}>
            {t`Delete all unused images`}
          </DeleteButton>
        </SettingRow>
      )}
    </SettingsSection>
  );
}
