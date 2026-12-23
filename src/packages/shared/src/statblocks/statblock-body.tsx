import { useLingui } from '@lingui/react/macro';

import { Alert, Heading, HeadingSize, Spinner, Tone } from '@lorewyrm/design-system';

import { MonsterStatblock } from '../compendium/monster-statblock';
import { MarkdownText } from '../markdown/markdown-text';
import { RulesLoadError } from '../rule-engine/rules-load-error';
import { StatblockSection } from './statblock-body.styled';
import { StatblockFailure } from './statblock-failure';
import { abilitiesOf, type StatblockViewState } from './use-statblock-view';

export function StatblockBody({ view, failure, retry }: StatblockViewState) {
  const { t } = useLingui();

  if (failure === StatblockFailure.Loading) {
    return <RulesLoadError onRetry={retry} />;
  }
  if (failure) {
    return (
      <Alert
        tone={Tone.Danger}
        title={t`The stat block could not be shown`}
        description={t`The rule system did not accept its values. They are still saved.`}
      />
    );
  }
  if (!view) {
    return <Spinner label={t`Loading the stat block`} />;
  }

  return (
    <MonsterStatblock subtitle={view.subtitle} facts={view.facts} abilities={abilitiesOf(view)}>
      {view.sections.map((section) => (
        <StatblockSection key={section.id}>
          {section.label && (
            <Heading level={3} size={HeadingSize.Small}>
              {section.label}
            </Heading>
          )}
          <MarkdownText>{section.text}</MarkdownText>
        </StatblockSection>
      ))}
    </MonsterStatblock>
  );
}
