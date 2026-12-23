import { useLingui } from '@lingui/react/macro';
import { useId, useMemo } from 'react';
import { graphql, useFragment } from 'react-relay';

import {
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  Heading,
  HeadingSize,
} from '@lorewyrm/design-system';
import type { DerivedStats, RollDescription } from '@lorewyrm/plugin-api';

import { PageSection } from '../pages/page';
import { packOf } from '../rule-engine/parse-pack';
import { useLocalize } from '../rule-engine/use-localize';
import { useQuietPluginSource } from '../rule-engine/use-plugin-source';
import { valueLabel } from '../rule-engine/value-label';
import type { storedCharacterValues_character$key } from './__generated__/storedCharacterValues_character.graphql';
import { parsePlay } from './use-character-play';

type StoredValue = { key: string; label: string; text: string };

function StoredValues({ title, values }: { title: string; values: readonly StoredValue[] }) {
  const headingId = useId();

  return (
    values.length > 0 && (
      <PageSection aria-labelledby={headingId}>
        <Heading level={2} size={HeadingSize.Small} id={headingId}>
          {title}
        </Heading>
        <DescriptionList>
          {values.map(({ key, label, text }) => (
            <DescriptionItem key={key}>
              <DescriptionTerm>{label}</DescriptionTerm>
              <DescriptionDetails>{text}</DescriptionDetails>
            </DescriptionItem>
          ))}
        </DescriptionList>
      </PageSection>
    )
  );
}

export function StoredCharacterValues({ character: characterRef }: { character: storedCharacterValues_character$key }) {
  const { t } = useLingui();
  const localize = useLocalize();
  const { ruleSystem, play, calculation } = useFragment(
    graphql`
      fragment storedCharacterValues_character on Character {
        ruleSystem {
          id
        }
        play
        calculation {
          pluginVersion
          stats
          rolls(locale: $locale)
        }
      }
    `,
    characterRef,
  );
  const source = useQuietPluginSource(calculation && { systemId: ruleSystem.id, version: calculation.pluginVersion });
  const pack = useMemo(() => packOf(source ?? null), [source]);
  const { stats, rolls } = useMemo(
    () => ({
      stats: calculation ? (JSON.parse(calculation.stats) as DerivedStats) : null,
      rolls: calculation?.rolls ? (JSON.parse(calculation.rolls) as RollDescription[]) : [],
    }),
    [calculation],
  );

  if (!stats) {
    return null;
  }

  const labelOf = (key: string) => (pack ? valueLabel(pack, key, localize) : key);
  const { used = {} } = parsePlay(play);
  const resources = Object.entries(stats.resources ?? {}).map(([key, { max }]) => {
    const left = Math.max(0, max - (used[key] ?? 0));
    return { key, label: labelOf(key), text: t`${left} of ${max}` };
  });
  const values = [
    ...Object.entries(stats.values).map(([key, value]) => ({ key, label: labelOf(key), text: String(value) })),
    ...Object.entries(stats.texts ?? {}).map(([key, text]) => ({ key, label: labelOf(key), text: localize(text) })),
  ];

  return (
    <>
      <StoredValues title={t`Saved resources`} values={resources} />
      <StoredValues title={t`Saved values`} values={values} />
      <StoredValues
        title={t`Saved rolls`}
        values={rolls.map(({ id, label, text, damage = [] }) => ({
          key: id,
          label: label ?? id,
          text: [text, ...damage.map((part) => part.text)].join(' · '),
        }))}
      />
    </>
  );
}
