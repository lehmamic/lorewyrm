import { useLingui } from '@lingui/react/macro';
import { Pencil, Trash2 } from 'lucide-react';

import { AppThemeScope, Button, ButtonVariant, Card, ControlSize, HeadingSize } from '@lorewyrm/design-system';

import { HeaderLineHeading } from '../plugin-display/header-line.styled';
import { PluginDisplay } from '../plugin-display/plugin-display';
import { PluginDisplaySurface } from '../plugin-display/plugin-display-surface';
import { PrintLink } from '../print/print-link';
import { statblockPrintPath } from '../routing/app-path';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import type { statblockDocument_statblock$data } from './__generated__/statblockDocument_statblock.graphql';
import { CardActions, CardHead, CardHeading } from './statblock-card.styled';
import { StatblockOrigin } from './statblock-origin';
import { StatblockReading } from './statblock-reading';
import { StatblockUsage } from './statblock-usage';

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
  const theme = useRuleEntries()?.pack.theme;

  return (
    <PluginDisplay theme={theme} surface={PluginDisplaySurface.Bare}>
      <Card>
        <CardHead>
          <CardHeading>
            <HeaderLineHeading level={2} size={HeadingSize.ExtraLarge}>
              {statblock.name}
            </HeaderLineHeading>
            <StatblockOrigin
              campaignId={statblock.campaignId}
              baseName={resolved?.baseName ?? null}
              baseEntryId={statblock.baseEntryId ?? null}
              baseStatblockId={statblock.baseStatblockId ?? null}
              copiedFromEntryId={statblock.copiedFromEntryId ?? null}
            />
          </CardHeading>
          <AppThemeScope>
            <CardActions>
              <Button
                size={ControlSize.Small}
                variant={ButtonVariant.Primary}
                iconStart={<Pencil aria-hidden />}
                onClick={onEdit}
              >
                {t`Edit`}
              </Button>
              <PrintLink
                id="statblock.print"
                label={t`Print card`}
                path={statblockPrintPath(statblock.campaignId, statblock.id)}
                size={ControlSize.Small}
              />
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
          </AppThemeScope>
        </CardHead>
        <StatblockReading statblock={statblock} pluginId={pluginId} />
        <StatblockUsage campaignId={statblock.campaignId} statblockId={statblock.id} />
      </Card>
    </PluginDisplay>
  );
}
