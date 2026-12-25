import { useLingui } from '@lingui/react/macro';
import { Skull } from 'lucide-react';
import { useMemo } from 'react';
import { graphql, useFragment } from 'react-relay';

import { ContentArea, ContentWidth, PrintCardGrid, PrintCardSize, PrintPaper, Spinner } from '@lorewyrm/design-system';
import type { LocalizedText } from '@lorewyrm/plugin-api';

import { PluginDisplay } from '../plugin-display/plugin-display';
import { PluginDisplaySurface } from '../plugin-display/plugin-display-surface';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { RulesLoadError } from '../rule-engine/rules-load-error';
import { BaseMissingAlert } from '../statblocks/base-missing-alert';
import { parseStatblockData } from '../statblocks/statblock-data';
import { StatblockFailure } from '../statblocks/statblock-failure';
import { abilitiesOf, useStatblockView } from '../statblocks/use-statblock-view';
import type { printStatblock_statblock$key } from './__generated__/printStatblock_statblock.graphql';
import { CardsAttribution } from './cards/cards-attribution';
import { PrintCardsRoot } from './cards/print-card-content.styled';
import { PrintMonsterCard } from './cards/print-monster-card';
import { PrintReady } from './print-document-context';
import { usePrintFormat } from './print-format-context';
import { PrintNotices } from './print-layout.styled';
import { PrintMessage } from './print-message';

type PrintStatblockProps = {
  statblock: printStatblock_statblock$key;
  pluginId: string;
  attribution: LocalizedText | undefined;
};

export function PrintStatblock({ statblock: statblockKey, pluginId, attribution }: PrintStatblockProps) {
  const { t } = useLingui();
  const format = usePrintFormat();
  const theme = useRuleEntries()?.pack.theme;
  const { name, data, view } = useFragment(
    graphql`
      fragment printStatblock_statblock on Statblock {
        name
        data
        view(locale: $locale) {
          data
          isBaseAvailable
        }
      }
    `,
    statblockKey,
  );
  const source = view?.data ?? data;
  const state = useStatblockView(
    pluginId,
    useMemo(() => parseStatblockData(source), [source]),
  );

  if (state.failure === StatblockFailure.Loading) {
    return (
      <ContentArea width={ContentWidth.Form}>
        <RulesLoadError onRetry={state.retry} />
      </ContentArea>
    );
  }
  if (state.failure) {
    return (
      <PrintMessage
        icon={<Skull />}
        title={t`The stat block could not be shown`}
        description={t`The rule system did not accept its values. They are still saved.`}
      />
    );
  }
  if (!state.view) {
    return <Spinner label={t`Loading the stat block`} />;
  }
  return (
    <>
      {view?.isBaseAvailable === false && (
        <PrintNotices>
          <BaseMissingAlert />
        </PrintNotices>
      )}
      <PluginDisplay theme={theme} surface={PluginDisplaySurface.Print}>
        <PrintPaper format={format}>
          <PrintCardsRoot>
            <PrintCardGrid size={PrintCardSize.Wide}>
              <PrintMonsterCard
                title={name}
                subtitle={state.view.subtitle}
                facts={state.view.facts}
                abilities={abilitiesOf(state.view)}
                sections={state.view.sections}
              />
            </PrintCardGrid>
            <CardsAttribution text={attribution} />
          </PrintCardsRoot>
          <PrintReady title={name} />
        </PrintPaper>
      </PluginDisplay>
    </>
  );
}
