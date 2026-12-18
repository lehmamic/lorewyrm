import { useLingui } from '@lingui/react/macro';
import { Pencil, Trash2 } from 'lucide-react';
import { useMemo } from 'react';

import { Button, ButtonVariant, Card, ControlSize, Heading, HeadingSize } from '@dm-tool/design-system';

import { MarkdownText } from '../markdown/markdown-text';
import type { statblockDocument_statblock$data } from './__generated__/statblockDocument_statblock.graphql';
import { BaseMissingAlert } from './base-missing-alert';
import { StatblockBody } from './statblock-body';
import { CardActions, CardHead, CardHeading, StatblockNotes } from './statblock-card.styled';
import { parseStatblockData } from './statblock-data';
import { StatblockOrigin } from './statblock-origin';
import { useStatblockView } from './use-statblock-view';

export type StatblockCardProps = {
  statblock: statblockDocument_statblock$data;
  pluginId: string;
  isDeleting: boolean;
  onEdit: () => void;
  onDelete: () => void;
};

export function StatblockCard({ statblock, pluginId, isDeleting, onEdit, onDelete }: StatblockCardProps) {
  const { t } = useLingui();
  const resolved = statblock.view;
  const data = useMemo(() => parseStatblockData(resolved?.data ?? statblock.data), [resolved, statblock.data]);
  const state = useStatblockView(pluginId, data);

  return (
    <Card>
      <CardHead>
        <CardHeading>
          <Heading level={2} size={HeadingSize.ExtraLarge}>
            {statblock.name}
          </Heading>
          <StatblockOrigin
            campaignId={statblock.campaignId}
            baseName={resolved?.baseName ?? null}
            baseEntryId={statblock.baseEntryId ?? null}
            baseStatblockId={statblock.baseStatblockId ?? null}
            copiedFromEntryId={statblock.copiedFromEntryId ?? null}
          />
        </CardHeading>
        <CardActions>
          <Button
            size={ControlSize.Small}
            variant={ButtonVariant.Primary}
            iconStart={<Pencil aria-hidden />}
            onClick={onEdit}
          >
            {t`Edit`}
          </Button>
          <Button
            size={ControlSize.Small}
            variant={ButtonVariant.Ghost}
            iconStart={<Trash2 aria-hidden />}
            onClick={onDelete}
            disabled={isDeleting}
          >
            {t`Delete`}
          </Button>
        </CardActions>
      </CardHead>
      {resolved?.isBaseAvailable === false && <BaseMissingAlert />}
      <StatblockBody {...state} />
      {statblock.notes && (
        <StatblockNotes>
          <Heading level={3} size={HeadingSize.Small}>
            {t`Notes`}
          </Heading>
          <MarkdownText>{statblock.notes}</MarkdownText>
        </StatblockNotes>
      )}
    </Card>
  );
}
