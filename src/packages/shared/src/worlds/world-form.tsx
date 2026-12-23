import { useLingui } from '@lingui/react/macro';
import { BookOpen, Sparkles } from 'lucide-react';

import { ChoiceCard, ChoiceCardGroup, Combobox, Field, Input } from '@lorewyrm/design-system';

import { AppearanceFields } from '../appearance/appearance-fields';
import { MarkdownInput } from '../markdown/markdown-input';
import type { RuleSystemOption } from '../rule-systems/rule-system-option';
import { RuleSystemSelect } from '../rule-systems/rule-system-select';
import { type WorldDraft, WorldDraftKind } from './world-draft';
import { WorldFormRoot } from './world-form.styled';

type WorldFormProps = {
  value: WorldDraft;
  onChange: (value: WorldDraft) => void;
  ruleSystems: ReadonlyArray<RuleSystemOption>;
};

export function WorldForm({ value, onChange, ruleSystems }: WorldFormProps) {
  const { t } = useLingui();
  const isOwn = value.kind === WorldDraftKind.Own;
  const ruleSystem = ruleSystems.find((system) => system.id === value.ruleSystemId);
  const settings = ruleSystem?.officialSettings ?? [];
  const hasNoListedSettings = ruleSystem !== undefined && settings.length === 0;

  return (
    <WorldFormRoot>
      <Field label={t`Kind of world`}>
        <ChoiceCardGroup
          value={value.kind}
          onValueChange={(kind) => onChange({ ...value, kind: kind as WorldDraftKind })}
        >
          <ChoiceCard
            value={WorldDraftKind.Own}
            icon={<Sparkles />}
            title={t`Own world`}
            description={t`A homebrew world you build yourself.`}
          />
          <ChoiceCard
            value={WorldDraftKind.OfficialSetting}
            icon={<BookOpen />}
            title={t`Official setting`}
            description={t`A published setting of a rule system, like Eberron.`}
          />
        </ChoiceCardGroup>
      </Field>

      {isOwn ? (
        <Field label={t`Name`} required>
          <Input
            value={value.name}
            maxLength={120}
            placeholder={t`e.g. Aerthos`}
            onChange={(event) => onChange({ ...value, name: event.target.value })}
          />
        </Field>
      ) : (
        <>
          <Field label={t`Rule system`} required>
            <RuleSystemSelect
              systems={ruleSystems}
              value={value.ruleSystemId}
              onValueChange={(ruleSystemId) => onChange({ ...value, ruleSystemId, settingName: '' })}
            />
          </Field>
          {hasNoListedSettings ? (
            <Field
              label={t`Setting`}
              required
              description={t`This rule system lists no settings. Enter the name of the setting.`}
            >
              <Input
                value={value.settingName}
                maxLength={120}
                onChange={(event) => onChange({ ...value, settingName: event.target.value })}
              />
            </Field>
          ) : (
            <Field label={t`Setting`} required description={t`Only settings of the chosen rule system are listed.`}>
              <Combobox
                value={value.settingName || null}
                onValueChange={(settingName) => onChange({ ...value, settingName })}
                options={settings.map((setting) => ({ value: setting, label: setting }))}
                placeholder={t`Choose a setting`}
                searchPlaceholder={t`Search settings`}
                emptyText={t`No setting found`}
              />
            </Field>
          )}
        </>
      )}

      <Field label={t`Description`} description={t`Optional. What is this world about?`}>
        <MarkdownInput
          value={value.description}
          minRows={3}
          onChange={(description) => onChange({ ...value, description })}
        />
      </Field>

      <AppearanceFields value={value.appearance} onChange={(appearance) => onChange({ ...value, appearance })} />
    </WorldFormRoot>
  );
}
