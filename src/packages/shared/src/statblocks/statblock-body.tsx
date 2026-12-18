import { useLingui } from '@lingui/react/macro';

import { Alert, Heading, HeadingSize, Spinner, Tone } from '@dm-tool/design-system';

import { MonsterStatblock } from '../compendium/monster-statblock';
import { MarkdownText } from '../markdown/markdown-text';
import { StatblockSection } from './statblock-body.styled';
import type { StatblockViewState } from './use-statblock-view';

export function StatblockBody({ view, hasFailed }: StatblockViewState) {
  const { t } = useLingui();

  if (hasFailed) {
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
    <MonsterStatblock
      subtitle={view.subtitle}
      facts={view.facts}
      abilities={view.scores.map(({ id, label, score, modifier, save }) => ({
        key: id,
        label,
        score,
        modifier: modifier ?? null,
        save: save ?? null,
      }))}
    >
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
