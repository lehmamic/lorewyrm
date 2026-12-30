import { useCallback, useState } from 'react';

import type { PluginPack } from '@lorewyrm/plugin-api';

import { useLocalize } from '../../rule-engine/use-localize';
import type { ItemsContent } from '../sheet-content';
import type { SheetPlay } from '../sheet-play';
import type { SheetSectionLevel } from '../sheet-section';
import { useHoldingAccess } from './holding-access';
import { HoldingCommands } from './holding-commands';
import { type HoldingDialogState, HoldingPanel } from './holding-panel';
import { dueTurns } from './holding-state';
import { useCallTurn } from './use-call-turn';
import type { AskedHolding } from './use-holding';

type HoldingTabProps = {
  asked: AskedHolding | null;
  pack: PluginPack;
  content: ItemsContent | null;
  play: SheetPlay | null;
  onShow: (() => void) | null;
};

// The commands stay registered while another tab is open, so the open dialog lives beside the panel.
export function useHoldingTab({ asked, pack, content, play, onShow }: HoldingTabProps) {
  const localize = useLocalize();
  const { mayCall } = useHoldingAccess();
  const [dialog, setDialog] = useState<HoldingDialogState | null>(null);
  const values = content?.character.play;
  const call = useCallTurn(play);
  const show = useCallback(
    (next: HoldingDialogState) => {
      onShow?.();
      setDialog(next);
    },
    [onShow],
  );
  const onAdd = useCallback(() => show({ kind: 'add' }), [show]);
  const onTake = useCallback(() => show({ kind: 'turn' }), [show]);

  if (!asked || !content) {
    return null;
  }
  return {
    commands: onShow && play && !play.isFrozen && asked.terms && (
      <HoldingCommands
        name={localize(asked.holding.name)}
        isDue={dueTurns(values) > 0}
        onAdd={onAdd}
        onTake={onTake}
        onCall={mayCall ? call : null}
      />
    ),
    panel: (level: SheetSectionLevel) => (
      <HoldingPanel
        asked={asked}
        pack={pack}
        content={content}
        level={level}
        dialog={dialog}
        onDialogChange={setDialog}
        onCall={call}
      />
    ),
  };
}
