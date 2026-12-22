import { useLingui } from '@lingui/react/macro';

import { Checkbox, Field, NumberInput } from '@lorewyrm/design-system';
import type { StatblockData, StatblockField, StatblockScores } from '@lorewyrm/plugin-api';

import { isJsonObject } from '../compendium/parse-json';
import { useLocale } from '../i18n/locale-provider';
import { useLocalize } from '../rule-engine/use-localize';
import type { StatblockValue } from './statblock-data';
import { FieldGroup, FieldGroupLabel } from './statblock-field.styled';
import { ScoreCell, ScoreGrid } from './statblock-scores-field.styled';

export type StatblockScoresFieldProps = {
  field: StatblockField;
  label: string;
  data: StatblockData;
  onChange: (id: string, value: StatblockValue | null) => void;
};

export function StatblockScoresField({ field, label, data, onChange }: StatblockScoresFieldProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const localize = useLocalize();
  const { marks, options = [] } = field;
  const value = data[field.id];
  const scores: StatblockScores = isJsonObject(value) ? (value as StatblockScores) : {};
  const marked = marks ? data[marks.id] : undefined;
  const markedIds = options
    .map(({ id }) => id)
    .filter((id) => Array.isArray(marked) && marked.some((mark) => mark === id));

  const setScore = (id: string, score: number | null) => {
    const others = Object.fromEntries(Object.entries(scores).filter(([key]) => key !== id));
    onChange(field.id, score === null ? others : { ...scores, [id]: { score: Math.round(score) } });
  };

  return (
    <FieldGroup>
      <FieldGroupLabel>{label}</FieldGroupLabel>
      <ScoreGrid>
        {options.map((option) => {
          const name = localize(option.label);
          const markLabel = marks && localize(marks.label);

          return (
            <ScoreCell key={option.id}>
              <Field label={name}>
                <NumberInput
                  value={scores[option.id]?.score ?? null}
                  onValueChange={(score) => setScore(option.id, score)}
                  min={field.min}
                  max={field.max}
                  locale={locale}
                  decrementLabel={t`Decrease ${name}`}
                  incrementLabel={t`Increase ${name}`}
                />
              </Field>
              {marks && (
                <Checkbox
                  label={markLabel}
                  aria-label={`${name}: ${markLabel}`}
                  checked={markedIds.includes(option.id)}
                  onCheckedChange={(checked) =>
                    onChange(
                      marks.id,
                      checked === true ? [...markedIds, option.id] : markedIds.filter((id) => id !== option.id),
                    )
                  }
                />
              )}
            </ScoreCell>
          );
        })}
      </ScoreGrid>
    </FieldGroup>
  );
}
