import { useLingui } from '@lingui/react/macro';
import { Swords } from 'lucide-react';
import { type ReactNode, useMemo } from 'react';
import { graphql, useFragment } from 'react-relay';
import { Link } from 'react-router';

import { Button, Combobox, EmptyState, Field, Spinner } from '@lorewyrm/design-system';
import type { PluginPack } from '@lorewyrm/plugin-api';

import { campaignEncountersPath } from '../routing/app-path';
import type { useRules_plugin$key } from '../rule-engine/__generated__/useRules_plugin.graphql';
import { RuleEntriesProvider } from '../rule-engine/rule-entries/rule-entries-provider';
import type { ReplacedEntry } from '../rule-engine/rule-entries/rule-entry';
import { RulesNeedUpdate } from '../rule-engine/rules-need-update';
import { RulesRequestBoundary } from '../rule-engine/rules-request-boundary';
import { RulePluginStatus } from '../rule-engine/use-rule-plugin-bundle';
import { useRules } from '../rule-engine/use-rules';
import { PublishDetailsScope } from '../side-tools/details/details-scope';
import type { initiativeTab_campaign$key } from './__generated__/initiativeTab_campaign.graphql';
import type { initiativeTab_session$key } from './__generated__/initiativeTab_session.graphql';
import { FightPicker, FightRoot } from './fight.styled';
import { type FightRules, noFightRules, useFightRules } from './fight-rules';
import { FightTracker } from './fight-tracker';
import type { SessionFights } from './use-session-fights';

type InitiativeTabProps = {
  campaign: initiativeTab_campaign$key;
  session: initiativeTab_session$key;
  fights: SessionFights;
  sceneId: string | null;
  encounterId: string | null;
  onPickEncounter: (encounterId: string) => void;
};

function WithFightRules({ pack, children }: { pack: PluginPack; children: (rules: FightRules) => ReactNode }) {
  return children(useFightRules(pack));
}

type WithRulePackProps = {
  plugin: useRules_plugin$key | null | undefined;
  children: (pack: PluginPack | null, replacedEntries: readonly ReplacedEntry[]) => ReactNode;
};

function WithRulePack({ plugin, children }: WithRulePackProps) {
  const { t } = useLingui();
  const { status, pack, replacedEntries } = useRules(plugin);

  return status === RulePluginStatus.Loading ? (
    <Spinner label={t`Loading the rule system`} />
  ) : (
    children(pack, replacedEntries)
  );
}

export function InitiativeTab({
  campaign: campaignRef,
  session: sessionRef,
  fights: { fightOf },
  sceneId,
  encounterId,
  onPickEncounter,
}: InitiativeTabProps) {
  const { t } = useLingui();
  const campaign = useFragment(
    graphql`
      fragment initiativeTab_campaign on Campaign {
        id
        ruleSystem {
          id
        }
        rulePlugin {
          systemId
          version
          ...useRules_plugin
        }
        rulePluginNeedsClientUpdate
        characters {
          id
          npcArticleId
        }
        encounters {
          id
          title
          scenes {
            articleId
            name
          }
          session {
            sessionId
          }
          ...fightTracker_encounter
        }
      }
    `,
    campaignRef,
  );
  const { id: sessionId, run } = useFragment(
    graphql`
      fragment initiativeTab_session on Session {
        id
        run {
          fights {
            encounterId
            endedAt
            ...fightTracker_fight
          }
        }
      }
    `,
    sessionRef,
  );
  const { encounters, characters } = campaign;
  const fights = run?.fights ?? [];
  const npcCharacterIds = useMemo(
    () => new Set(characters.flatMap(({ id, npcArticleId }) => (npcArticleId ? [id] : []))),
    [characters],
  );

  if (encounters.length === 0) {
    return (
      <EmptyState
        icon={<Swords />}
        title={t`No encounters yet`}
        description={t`Put monsters, stat blocks and NPCs together first.`}
        action={
          <Button asChild>
            <Link to={campaignEncountersPath(campaign.id)}>{t`Go to the encounters`}</Link>
          </Button>
        }
      />
    );
  }

  const ofScene = encounters.filter(({ scenes }) => scenes.some(({ articleId }) => articleId === sceneId));
  const ofSession = encounters.filter(
    (encounter) => !ofScene.includes(encounter) && encounter.session?.sessionId === sessionId,
  );
  const others = encounters.filter((encounter) => !ofScene.includes(encounter) && !ofSession.includes(encounter));
  const running = fights.findLast(({ endedAt }) => !endedAt);
  const picked =
    encounters.find(({ id }) => id === encounterId) ??
    encounters.find(({ id }) => id === running?.encounterId) ??
    ofScene[0] ??
    ofSession[0] ??
    null;
  const fight = fights.find((candidate) => candidate.encounterId === picked?.id) ?? null;
  const optionOf = (encounter: (typeof encounters)[number], group: string) => ({
    value: encounter.id,
    label: encounter.title,
    group,
  });

  const tracker = (rules: FightRules) =>
    picked ? (
      <FightTracker
        key={picked.id}
        sessionId={sessionId}
        encounter={picked}
        fight={fight}
        state={fightOf(picked.id)}
        npcCharacterIds={npcCharacterIds}
        rules={rules}
      />
    ) : (
      <EmptyState
        icon={<Swords />}
        title={t`Pick an encounter`}
        description={t`Choose who fights, then roll initiative.`}
      />
    );

  return (
    <FightRoot>
      <FightPicker>
        <Field label={t`Encounter`}>
          <Combobox
            options={[
              ...ofScene.map((encounter) => optionOf(encounter, t`In this scene`)),
              ...ofSession.map((encounter) => optionOf(encounter, t`In this session`)),
              ...others.map((encounter) => optionOf(encounter, t`All encounters`)),
            ]}
            value={picked?.id ?? null}
            onValueChange={onPickEncounter}
            placeholder={t`Pick an encounter`}
            searchPlaceholder={t`Search encounters`}
            emptyText={t`No encounter found`}
          />
        </Field>
      </FightPicker>
      {campaign.rulePluginNeedsClientUpdate && <RulesNeedUpdate />}
      <RulesRequestBoundary plugin={campaign.rulePlugin}>
        <WithRulePack plugin={campaign.rulePlugin}>
          {(pack, replacedEntries) =>
            pack ? (
              <RuleEntriesProvider
                systemId={campaign.ruleSystem.id}
                campaignId={campaign.id}
                onlyUnlocked
                pack={pack}
                replacedEntries={replacedEntries}
              >
                <PublishDetailsScope campaignId={campaign.id}>
                  <WithFightRules pack={pack}>{tracker}</WithFightRules>
                </PublishDetailsScope>
              </RuleEntriesProvider>
            ) : (
              tracker(noFightRules)
            )
          }
        </WithRulePack>
      </RulesRequestBoundary>
    </FightRoot>
  );
}
