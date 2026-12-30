import { useLingui } from '@lingui/react/macro';
import { RotateCcw } from 'lucide-react';
import { type ReactNode, useCallback, useId, useMemo } from 'react';
import { graphql } from 'react-relay';

import { Avatar, AvatarSize, Button, Heading, HeadingSize, Text, TextColor, TextSize } from '@lorewyrm/design-system';
import type { PluginPack, StatblockData, StatblockView } from '@lorewyrm/plugin-api';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import { CoreValueList } from '../core-values/core-value-list';
import { statblockCoreValues } from '../core-values/core-values';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useLocale } from '../i18n/locale-provider';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import { useLocalize } from '../rule-engine/use-localize';
import { CampaignRules, type LoadedCampaignRules } from '../session-run/campaign-rules';
import { type FightRules, noFightRules, useFightRules } from '../session-run/fight-rules';
import { parseStatblockData } from '../statblocks/statblock-data';
import { StatblockSourceKind } from '../statblocks/statblock-source';
import { useStatblockView } from '../statblocks/use-statblock-view';
import type { npcSheetEntryQuery } from './__generated__/npcSheetEntryQuery.graphql';
import type { npcSheetQuery } from './__generated__/npcSheetQuery.graphql';
import type { npcSheetStatblockQuery } from './__generated__/npcSheetStatblockQuery.graphql';
import { NpcIdentity, NpcSecrets, NpcSecretsHeader, NpcSheetActions } from './npc.styled';
import { NpcBoundary } from './npc-boundary';
import type { NpcStatblockChoice } from './npc-draft';
import { NpcGameMasterBadge } from './npc-game-master-badge';
import { NpcVitals } from './npc-vitals';
import { type NpcVitalsValue, withoutHarm } from './npc-vitals-values';
import { picksOf, type SavedPick } from './statblock-picks';
import { type StatblockEntryTexts, useEntryRequest, useEntryStatblock } from './use-entry-statblock';
import { useNpcVitalsStore } from './use-npc-vitals';

type Values = (view: StatblockView | null) => ReactNode;

const isHarmed = ({ damage, temporaryHitPoints, conditions }: NpcVitalsValue) =>
  damage > 0 || temporaryHitPoints > 0 || conditions.length > 0;

type SheetProps = {
  campaignId: string;
  articleId: string;
  name: string;
  role: string | null;
  vitals: NpcVitalsValue;
  choice: NpcStatblockChoice | null;
  picks: readonly SavedPick[];
};

// Compact leaves out what the panel title and the stat block already show
type SheetBodyProps = SheetProps & { isCompact?: boolean };

type ViewOfProps = { pluginId: string; data: StatblockData | null; children: Values };

// Also without data, so that what is typed stays when the values arrive
function ViewOf({ pluginId, data, children }: ViewOfProps) {
  return children(useStatblockView(pluginId, data).view);
}

type EntryViewProps = { pluginId: string; entry: StatblockEntryTexts; picks: readonly SavedPick[]; children: Values };

function ReadEntryView({ pluginId, entry, picks, children }: EntryViewProps) {
  const request = useEntryRequest(entry);
  const { reading } = useEntryStatblock(
    pluginId,
    request,
    useMemo(() => picksOf(picks), [picks]),
  );

  return (
    <ViewOf pluginId={pluginId} data={reading?.data ?? null}>
      {children}
    </ViewOf>
  );
}

type SourceProps = { pluginId: string; campaignId: string; picks: readonly SavedPick[]; children: Values };

function EntryView({ entryId, pluginId, campaignId, picks, children }: SourceProps & { entryId: string }) {
  const { locale } = useLocale();
  const { compendiumEntriesByIds } = useRevisitedQuery<npcSheetEntryQuery>(
    graphql`
      query npcSheetEntryQuery($ids: [String!]!, $campaignId: ID!, $locale: String!) {
        compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, locale: $locale) {
          name
          description
          data
          restricted
        }
      }
    `,
    { ids: [entryId], campaignId, locale },
  );
  const entry = compendiumEntriesByIds[0];

  return entry && !entry.restricted ? (
    <ReadEntryView pluginId={pluginId} entry={entry} picks={picks}>
      {children}
    </ReadEntryView>
  ) : (
    children(null)
  );
}

function OwnView({ statblockId, pluginId, children }: SourceProps & { statblockId: string }) {
  const { locale } = useLocale();
  const { statblock } = useRevisitedQuery<npcSheetStatblockQuery>(
    graphql`
      query npcSheetStatblockQuery($id: ID!, $locale: String!) {
        statblock(id: $id) {
          id
          data
          view(locale: $locale) {
            data
          }
        }
      }
    `,
    { id: statblockId, locale },
  );
  const source = statblock ? (statblock.view?.data ?? statblock.data) : null;
  const data = useMemo(() => (source === null ? null : parseStatblockData(source)), [source]);

  return (
    <ViewOf pluginId={pluginId} data={data}>
      {children}
    </ViewOf>
  );
}

function StatblockValues({ choice, ...props }: SourceProps & { choice: NpcStatblockChoice | null }) {
  if (choice?.kind === StatblockSourceKind.Entry) {
    return <EntryView entryId={choice.id} {...props} />;
  }
  if (choice?.kind === StatblockSourceKind.Statblock) {
    return <OwnView statblockId={choice.id} {...props} />;
  }
  return props.children(null);
}

function useResetCommand(isAvailable: boolean, reset: () => void) {
  const { t } = useLingui();
  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: 'npc.reset-vitals',
        title: t`Reset hit points and conditions`,
        section: AppCommandSection.Page,
        effect: AppCommandEffect.Change,
        icon: <RotateCcw aria-hidden />,
        parameters: noParameters,
        isAvailable,
        run: reset,
      },
    ],
    [isAvailable, reset, t],
  );
  useRegisterAppCommands(commands);
}

type ContentProps = SheetBodyProps & { rules: LoadedCampaignRules | null; fightRules: FightRules };

function SheetContent({ rules, fightRules, ...props }: ContentProps) {
  const { campaignId, articleId, name, role, choice, picks, isCompact = false } = props;
  const { t } = useLingui();
  const localize = useLocalize();
  const showUndo = useUndoToast();
  const store = useNpcVitalsStore(useMemo(() => new Map([[articleId, props.vitals]]), [articleId, props.vitals]));
  const vitals = store.valueOf(articleId) ?? props.vitals;
  const { change } = store;
  const hasHarm = isHarmed(vitals);

  const reset = useCallback(() => {
    const { damage, temporaryHitPoints, conditions } = vitals;
    change(articleId, withoutHarm);
    showUndo({
      title: t`Reset hit points and conditions of ${name}`,
      onUndo: () => change(articleId, (current) => ({ ...current, damage, temporaryHitPoints, conditions })),
    });
  }, [articleId, change, name, showUndo, t, vitals]);
  useResetCommand(hasHarm, reset);

  const content = (view: StatblockView | null) => {
    const hitPoints = rules?.pack.initiative?.hitPoints;
    const maximum = hitPoints ? (view?.values?.[hitPoints] ?? null) : null;
    // The hit points stand above, with what the game master has set
    const shown =
      view && rules && !isCompact
        ? statblockCoreValues(rules.pack, view, localize).filter(({ key }) => key !== hitPoints)
        : [];

    return (
      <>
        <NpcVitals
          name={name}
          statblockMaximum={maximum}
          vitals={vitals}
          rules={fightRules}
          onChange={(update) => change(articleId, update)}
        />
        {shown.length > 0 && <CoreValueList values={shown} />}
      </>
    );
  };

  return (
    <>
      {!isCompact && (
        <NpcIdentity>
          <Avatar name={name} alt="" size={AvatarSize.Medium} />
          <div>
            <Text>{name}</Text>
            {role && (
              <Text size={TextSize.Small} color={TextColor.Muted}>
                {role}
              </Text>
            )}
          </div>
        </NpcIdentity>
      )}
      {rules?.pluginId ? (
        <NpcBoundary key={choice?.id ?? 'none'} errorFallback={content(null)}>
          <StatblockValues choice={choice} picks={picks} pluginId={rules.pluginId} campaignId={campaignId}>
            {content}
          </StatblockValues>
        </NpcBoundary>
      ) : (
        content(null)
      )}
      <NpcSheetActions>
        <Button iconStart={<RotateCcw aria-hidden />} disabled={!hasHarm} onClick={reset}>
          {t`Reset hit points and conditions`}
        </Button>
      </NpcSheetActions>
    </>
  );
}

function WithFightRules({ pack, children }: { pack: PluginPack; children: (rules: FightRules) => ReactNode }) {
  return children(useFightRules(pack));
}

type FightRulesProps = {
  campaignId: string;
  children: (rules: LoadedCampaignRules | null, fightRules: FightRules) => ReactNode;
};

export function CampaignFightRules({ campaignId, children }: FightRulesProps) {
  const { campaign } = useRevisitedQuery<npcSheetQuery>(
    graphql`
      query npcSheetQuery($campaignId: ID!) {
        campaign(id: $campaignId) {
          ...campaignRules_campaign
        }
      }
    `,
    { campaignId },
  );
  const plain = children(null, noFightRules);

  return campaign ? (
    <CampaignRules campaign={campaign}>
      {(rules) =>
        rules ? <WithFightRules pack={rules.pack}>{(fightRules) => children(rules, fightRules)}</WithFightRules> : plain
      }
    </CampaignRules>
  ) : (
    plain
  );
}

export function NpcSheetBody(props: SheetBodyProps) {
  return (
    <CampaignFightRules campaignId={props.campaignId}>
      {(rules, fightRules) => <SheetContent {...props} rules={rules} fightRules={fightRules} />}
    </CampaignFightRules>
  );
}

export function NpcSheet(props: SheetProps) {
  const { t } = useLingui();
  const headingId = useId();

  return (
    <NpcSecrets aria-labelledby={headingId}>
      <NpcSecretsHeader>
        <Heading level={3} size={HeadingSize.Medium} id={headingId}>
          {t`Character sheet`}
        </Heading>
        <NpcGameMasterBadge />
      </NpcSecretsHeader>
      <NpcBoundary>
        <NpcSheetBody {...props} />
      </NpcBoundary>
    </NpcSecrets>
  );
}
