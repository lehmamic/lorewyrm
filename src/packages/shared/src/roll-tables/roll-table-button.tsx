import { useLingui } from '@lingui/react/macro';
import { Dices } from 'lucide-react';
import { useMemo, useState } from 'react';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import type { LootTargets } from './loot-target';
import { RollControl } from './roll-table.styled';
import { RollTableDialog } from './roll-table-dialog';

type RollTableButtonProps = {
  // Unique among the commands of the page
  commandId: string;
  campaignId: string;
  systemId: string;
  targets?: LootTargets;
};

export function RollTableButton({ commandId, campaignId, systemId, targets }: RollTableButtonProps) {
  const { t } = useLingui();
  const [isOpen, setIsOpen] = useState(false);
  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: commandId,
        title: t`Roll a table`,
        section: AppCommandSection.Page,
        effect: AppCommandEffect.Show,
        icon: <Dices aria-hidden />,
        parameters: noParameters,
        isAvailable: true,
        run: () => setIsOpen(true),
      },
    ],
    [commandId, t],
  );
  useRegisterAppCommands(commands);

  return (
    <>
      <RollControl type="button" iconStart={<Dices aria-hidden />} onClick={() => setIsOpen(true)}>
        {t`Roll a table`}
      </RollControl>
      <RollTableDialog
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        campaignId={campaignId}
        source={{ systemId }}
        targets={targets}
      />
    </>
  );
}
