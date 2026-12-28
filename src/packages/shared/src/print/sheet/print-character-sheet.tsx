import { useLingui } from '@lingui/react/macro';
import { CloudOff, ScrollText } from 'lucide-react';
import { useMemo } from 'react';

import { MarkdownView, PrintPaper, Spinner } from '@lorewyrm/design-system';
import type { CharacterDraft } from '@lorewyrm/plugin-api';

import { useIsLocked } from '../../character-sheet/features/list-picks';
import { packOfSheet } from '../../character-sheet/preview-sections';
import { usedEntries } from '../../character-sheet/sheet-content';
import { type CharacterSheetData, useCharacterSheet } from '../../character-sheet/use-character-sheet';
import { useRechargeText } from '../../character-sheet/use-recharge-text';
import { useLocale } from '../../i18n/locale-provider';
import { useMeasures } from '../../measures/use-measures';
import { PluginDisplay } from '../../plugin-display/plugin-display';
import { PluginDisplaySurface } from '../../plugin-display/plugin-display-surface';
import { LoadStatus } from '../../rule-engine/rule-entries/load-status';
import { useLoadRuleEntries } from '../../rule-engine/rule-entries/use-load-rule-entries';
import type { LoadedRules } from '../../rule-engine/rules-boundary';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { usePrintFormat } from '../print-format-context';
import { plainMarkdown } from '../print-markdown';
import { PrintMessage } from '../print-message';
import { useFontsReady } from '../use-fonts-ready';
import { PrintSheet } from './print-sheet';
import { PrintAttribution } from './print-sheet.styled';
import { PrintSheetFallback } from './print-sheet-fallback';

type PrintCharacterSheetProps = LoadedRules & {
  name: string;
  character: CharacterDraft;
  stored: CharacterSheetData | null;
};

export function PrintCharacterSheet({ name, character, stored, pack: wholePack, pluginId }: PrintCharacterSheetProps) {
  const pack = useMemo(() => packOfSheet(wholePack), [wholePack]);
  const { t } = useLingui();
  const format = usePrintFormat();
  const { locale } = useLocale();
  const localize = useLocalize();
  const measures = useMeasures();
  const rechargeText = useRechargeText(pack.sheet?.rests);
  const find = useFindEntry(pack);
  const isLocked = useIsLocked();
  const data = useCharacterSheet(pluginId, character, true, stored);
  const status = useLoadRuleEntries(usedEntries(character, data));
  const areFontsReady = useFontsReady(pack.theme?.headingFont);

  if (!pack.sheet) {
    return <PrintMessage icon={<ScrollText />} title={t`This rule system has no character sheet yet`} />;
  }
  if (status === LoadStatus.Failed) {
    return (
      <PrintMessage
        icon={<CloudOff />}
        title={t`This could not be loaded`}
        description={t`Check your connection and reload the page.`}
      />
    );
  }
  if (data?.hasFailed) {
    return (
      <PrintMessage
        icon={<ScrollText />}
        title={t`The rule system could not calculate this character`}
        description={t`Calculated values are missing until the character is complete.`}
      />
    );
  }
  if (!data || status === LoadStatus.Loading || !areFontsReady) {
    return <Spinner label={t`Loading the character sheet`} />;
  }

  const content = { name, character, data, find, isLocked, pack, localize, measures, rechargeText };
  const printedContent = JSON.stringify([format, locale, measures.system, name, character, data.stats, data.rolls]);
  const attribution = pack.attribution && (
    <PrintAttribution>
      <MarkdownView components={plainMarkdown}>{localize(pack.attribution)}</MarkdownView>
    </PrintAttribution>
  );
  return (
    <PluginDisplay theme={pack.theme} surface={PluginDisplaySurface.Print}>
      <PrintPaper format={format}>
        {pack.sheet.print ? (
          <PrintSheet
            key={printedContent}
            print={pack.sheet.print}
            content={content}
            format={format}
            attribution={attribution}
          />
        ) : (
          <>
            <PrintSheetFallback sections={pack.sheet.sections} content={content} />
            {attribution}
          </>
        )}
      </PrintPaper>
    </PluginDisplay>
  );
}
