import { useLingui } from '@lingui/react/macro';
import { Check, CircleDashed, Ellipsis, Languages, Trash2 } from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Field,
  IconButton,
  SegmentedControl,
  Text,
  TextColor,
  TextSize,
} from '@lorewyrm/design-system';

import { type Locale, localeNames, locales } from '../i18n/locale';
import { useLanguageName } from '../i18n/use-language-name';
import { LanguageRow, LanguageSwitchRoot, LanguageTagText, MissingWord } from './article-editor.styled';

type ArticleLanguageSwitchProps = {
  selected: Locale;
  written: readonly Locale[];
  // The languages that had a text before the editor was opened.
  stored: readonly Locale[];
  foreign: readonly string[];
  onSelect: (language: Locale) => void;
  onAssign: (to: Locale) => void;
  onRemove: () => void;
};

export function ArticleLanguageSwitch({
  selected,
  written,
  stored,
  foreign,
  onSelect,
  onAssign,
  onRemove,
}: ArticleLanguageSwitchProps) {
  const { t } = useLingui();
  const languageName = useLanguageName();
  const isWritten = written.includes(selected);
  const others = [...written.filter((language) => language !== selected), ...foreign];
  const targets = isWritten ? locales.filter((language) => language !== selected && !written.includes(language)) : [];
  const canRemove = isWritten && written.some((language) => language !== selected);
  const name = languageName(selected);
  const otherName = others.length > 0 ? languageName(others[0]!) : null;

  return (
    <LanguageSwitchRoot>
      <Field label={t`Language`}>
        <LanguageRow>
          <SegmentedControl
            value={selected}
            onValueChange={(language) => onSelect(language as Locale)}
            options={locales.map((language) => {
              const isMissing = !written.includes(language);
              const nativeName = localeNames[language];

              return {
                value: language,
                icon: isMissing ? <CircleDashed aria-hidden /> : <Check aria-hidden />,
                label: (
                  <>
                    {nativeName}
                    {isMissing && <MissingWord>{t`missing`}</MissingWord>}
                  </>
                ),
                'aria-label': isMissing ? t`${nativeName}, missing` : nativeName,
              };
            })}
          />
          {(targets.length > 0 || canRemove) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <IconButton label={t`Language actions`} icon={<Ellipsis aria-hidden />} />
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {targets.map((target) => {
                  const targetName = languageName(target);

                  return (
                    <DropdownMenuItem key={target} icon={<Languages aria-hidden />} onSelect={() => onAssign(target)}>
                      {t`This text is ${targetName}`}
                    </DropdownMenuItem>
                  );
                })}
                {canRemove && (
                  <DropdownMenuItem icon={<Trash2 aria-hidden />} destructive onSelect={onRemove}>
                    {t`Remove the ${name} text`}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </LanguageRow>
      </Field>
      {!isWritten && otherName && (
        <Text size={TextSize.Small} color={TextColor.Muted}>
          {stored.includes(selected)
            ? t`The ${name} text is removed when you save.`
            : t`There is no ${name} text yet. What you enter is added, the ${otherName} text stays.`}
        </Text>
      )}
    </LanguageSwitchRoot>
  );
}

// Which of the fields beside the switch belong to the chosen language.
export function LanguageTag({ language }: { language: Locale }) {
  return <LanguageTagText aria-hidden>{localeNames[language]}</LanguageTagText>;
}
