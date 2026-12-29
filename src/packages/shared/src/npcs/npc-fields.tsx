import { Field } from '@lorewyrm/design-system';

import { LanguageTag } from '../articles/article-language-switch';
import type { Locale } from '../i18n/locale';
import { MarkdownInput } from '../markdown/markdown-input';
import type { NpcDraft, NpcTextValues } from './npc-draft';
import { NpcRulesFields } from './npc-rules-fields';
import { NpcSecretsGroup } from './npc-secrets-group';
import { npcSecretFields, type NpcTextField, npcTextFields } from './npc-text-field';
import { useNpcLabels } from './use-npc-labels';

export type NpcFieldsProps = {
  campaignId: string;
  draft: NpcDraft;
  // The entry of the saved NPC that has choices made
  chosenEntryId: string | null;
  isCompanion: boolean;
  onChange: (patch: Partial<NpcDraft>) => void;
  language: Locale;
  // The texts in the chosen language
  texts: NpcTextValues;
  onTextsChange: (patch: Partial<NpcTextValues>) => void;
};

export function NpcFields({
  campaignId,
  draft,
  chosenEntryId,
  isCompanion,
  onChange,
  language,
  texts,
  onTextsChange,
}: NpcFieldsProps) {
  const labels = useNpcLabels();
  const textField = (field: NpcTextField) => (
    <Field
      key={`${language}-${field}`}
      label={
        <>
          {labels[field]}
          <LanguageTag language={language} />
        </>
      }
    >
      <MarkdownInput
        language={language}
        value={texts[field]}
        onChange={(text) => onTextsChange({ [field]: text })}
        minRows={3}
      />
    </Field>
  );

  return (
    <>
      {npcTextFields.map(textField)}
      <NpcSecretsGroup level={2} isCompact>
        {npcSecretFields.map(textField)}
        <NpcRulesFields
          campaignId={campaignId}
          draft={draft}
          chosenEntryId={chosenEntryId}
          isCompanion={isCompanion}
          onChange={onChange}
        />
      </NpcSecretsGroup>
    </>
  );
}
