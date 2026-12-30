import { useLingui } from '@lingui/react/macro';
import { ArrowLeft, ArrowRight, Check, Globe, Plus } from 'lucide-react';
import { useReducer } from 'react';
import { graphql } from 'react-relay';
import { useNavigate } from 'react-router';

import {
  Button,
  ButtonVariant,
  ChoiceCard,
  ChoiceCardGroup,
  ContentWidth,
  Field,
  Heading,
  Select,
  Stepper,
  StepState,
} from '@lorewyrm/design-system';

import { useAnnounceUnsavedDraft } from '../../app-steering/unsaved-input-context';
import { toAppearanceInput } from '../../appearance/appearance-draft';
import { CampaignBasicsFields } from '../../campaigns/campaign-basics-fields';
import {
  type ExistingWorld,
  initialNewCampaignState,
  isStepValid,
  lockedRuleSystemId,
  newCampaignReducer,
  NewCampaignStep,
  newCampaignSteps,
  WorldChoice,
} from '../../campaigns/new-campaign-flow';
import { toPartyInput } from '../../campaigns/party-draft';
import { PartyEditor } from '../../campaigns/party-editor';
import { toRhythmInput } from '../../campaigns/rhythm-draft';
import { RhythmEditor } from '../../campaigns/rhythm-editor';
import { useCreateCampaignMutation } from '../../campaigns/use-create-campaign-mutation';
import { useErrorToast } from '../../feedback/use-error-toast';
import { useRevisitedQuery } from '../../relay/use-revisited-query';
import { campaignPath } from '../../routing/app-path';
import { optionalParameter, type UrlSchema, useUrlState } from '../../routing/url-state';
import { firstActiveRuleSystem } from '../../rule-systems/rule-system-option';
import { WizardCard, WizardFooter, WizardFooterEnd } from '../../workflows/wizard.styled';
import { toWorldDraftInput } from '../../worlds/world-draft';
import { WorldForm } from '../../worlds/world-form';
import { FormHint } from '../form-actions.styled';
import { Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { newCampaignPageQuery } from './__generated__/newCampaignPageQuery.graphql';

const newCampaignSchema: UrlSchema<{ world: string | null }> = { world: optionalParameter('world') };

function NewCampaignWizard() {
  const { t } = useLingui();
  const navigate = useNavigate();
  const [{ world: preselectedWorldId }] = useUrlState(newCampaignSchema);
  const showError = useErrorToast();
  const createCampaign = useCreateCampaignMutation();
  const data = useRevisitedQuery<newCampaignPageQuery>(
    graphql`
      query newCampaignPageQuery {
        myWorlds {
          id
          name
          kind
          viewerCanEdit
          ruleSystem {
            id
          }
        }
        ruleSystems {
          id
          name
          status
          officialSettings
          maxStartLevel
        }
      }
    `,
    {},
  );
  const worlds = data.myWorlds.filter((world) => world.viewerCanEdit);
  const existingWorlds: ExistingWorld[] = worlds.map((world) => ({
    id: world.id,
    kind: world.kind,
    ruleSystemId: world.ruleSystem?.id ?? null,
  }));
  const [state, dispatch] = useReducer(newCampaignReducer, undefined, () =>
    initialNewCampaignState({
      defaultRuleSystemId: firstActiveRuleSystem(data.ruleSystems),
      worlds: existingWorlds,
      preselectedWorldId,
    }),
  );
  const { step: _step, ...draft } = state;
  useAnnounceUnsavedDraft(draft);

  const stepLabels: Record<NewCampaignStep, string> = {
    world: t`World`,
    basics: t`Basics`,
    party: t`Party`,
    rhythm: t`Rhythm`,
  };
  const stepHints: Record<NewCampaignStep, string> = {
    world: t`Choose a world or fill in the new one.`,
    basics: t`Give the campaign a name and a start level between 1 and 20.`,
    party: '',
    rhythm: t`Every time needs a day and a time; monthly times need at least one week.`,
  };
  const currentIndex = newCampaignSteps.indexOf(state.step);
  const isLast = currentIndex === newCampaignSteps.length - 1;
  const canContinue = isStepValid(state, state.step);
  const locked = lockedRuleSystemId(state, existingWorlds);

  const submit = async () => {
    const basics = state.basics;

    try {
      const response = await createCampaign.execute({
        input: {
          worldId: state.worldChoice === WorldChoice.Existing ? state.worldId : null,
          newWorld: state.worldChoice === WorldChoice.New ? toWorldDraftInput(state.newWorld) : null,
          kind: basics.kind,
          name: basics.name,
          pitch: basics.pitch.trim() || null,
          ruleSystemId: basics.ruleSystemId,
          startLevel: basics.startLevel ?? 1,
          party: toPartyInput(state.party),
          rhythm: toRhythmInput(state.rhythm),
          appearance: toAppearanceInput(basics.appearance),
        },
      });
      const id = response.createCampaign.campaign?.id;

      if (id) {
        void navigate(campaignPath(id));
      }
    } catch (error) {
      showError(error);
    }
  };

  return (
    <>
      <Stepper
        label={t`Steps`}
        steps={newCampaignSteps.map((step, index) => ({
          id: step,
          label: stepLabels[step],
          state:
            index < currentIndex ? StepState.Done : index === currentIndex ? StepState.Current : StepState.Upcoming,
          stateLabel: index < currentIndex ? t`done` : index === currentIndex ? t`current` : t`upcoming`,
        }))}
        onStepClick={(id) => dispatch({ type: 'goTo', step: id as NewCampaignStep })}
      />

      <WizardCard>
        <Heading level={2}>{stepLabels[state.step]}</Heading>

        {state.step === NewCampaignStep.World && (
          <>
            <ChoiceCardGroup
              aria-label={t`World`}
              value={state.worldChoice}
              onValueChange={(choice) => dispatch({ type: 'chooseWorld', choice: choice as WorldChoice })}
            >
              <ChoiceCard
                value={WorldChoice.Existing}
                icon={<Globe />}
                title={t`Existing world`}
                description={worlds.length > 0 ? t`Play in one of your worlds.` : t`You have no world yet.`}
                disabled={worlds.length === 0}
              />
              <ChoiceCard
                value={WorldChoice.New}
                icon={<Plus />}
                title={t`New world`}
                description={t`Create a world or pick an official setting.`}
              />
            </ChoiceCardGroup>
            {state.worldChoice === WorldChoice.Existing ? (
              <Field label={t`World`} required>
                <Select
                  value={state.worldId ?? ''}
                  placeholder={t`Choose a world`}
                  options={worlds.map((world) => ({ value: world.id, label: world.name }))}
                  onValueChange={(id) => {
                    const world = existingWorlds.find((candidate) => candidate.id === id);

                    if (world) {
                      dispatch({ type: 'selectWorld', world });
                    }
                  }}
                />
              </Field>
            ) : (
              <WorldForm
                value={state.newWorld}
                onChange={(world) => dispatch({ type: 'changeNewWorld', world })}
                ruleSystems={data.ruleSystems}
              />
            )}
          </>
        )}

        {state.step === NewCampaignStep.Basics && (
          <CampaignBasicsFields
            value={state.basics}
            onChange={(basics) => dispatch({ type: 'changeBasics', basics })}
            ruleSystems={data.ruleSystems}
            lockedRuleSystemHint={locked ? t`Fixed by the official setting of the world.` : null}
          />
        )}

        {state.step === NewCampaignStep.Party && (
          <PartyEditor value={state.party} onChange={(party) => dispatch({ type: 'changeParty', party })} />
        )}

        {state.step === NewCampaignStep.Rhythm && (
          <RhythmEditor value={state.rhythm} onChange={(rhythm) => dispatch({ type: 'changeRhythm', rhythm })} />
        )}

        <WizardFooter>
          <div>
            {currentIndex > 0 && (
              <Button
                variant={ButtonVariant.Ghost}
                iconStart={<ArrowLeft aria-hidden />}
                onClick={() => dispatch({ type: 'back' })}
              >
                {t`Back`}
              </Button>
            )}
          </div>
          <WizardFooterEnd>
            {!canContinue && stepHints[state.step] && <FormHint id="wizard-hint">{stepHints[state.step]}</FormHint>}
            {isLast ? (
              <Button
                variant={ButtonVariant.Primary}
                iconStart={<Check aria-hidden />}
                disabled={!canContinue}
                aria-describedby={canContinue ? undefined : 'wizard-hint'}
                isLoading={createCampaign.isProcessing}
                onClick={() => void submit()}
              >
                {t`Create campaign`}
              </Button>
            ) : (
              <Button
                variant={ButtonVariant.Primary}
                iconEnd={<ArrowRight aria-hidden />}
                disabled={!canContinue}
                aria-describedby={canContinue ? undefined : 'wizard-hint'}
                onClick={() => dispatch({ type: 'next' })}
              >
                {t`Next`}
              </Button>
            )}
          </WizardFooterEnd>
        </WizardFooter>
      </WizardCard>
    </>
  );
}

export function NewCampaignPage() {
  const { t } = useLingui();

  return (
    <Page
      width={ContentWidth.Form}
      title={t`New campaign`}
      description={t`World, basics, party and rhythm. You can change everything later.`}
    >
      <PageQueryBoundary>
        <NewCampaignWizard />
      </PageQueryBoundary>
    </Page>
  );
}
