import { useLingui } from '@lingui/react/macro';

import { Badge, Heading, HeadingSize, Text, TextColor, TextSize, Tone } from '@lorewyrm/design-system';
import type { PluginPack, StatblockChoice, StatblockPicks } from '@lorewyrm/plugin-api';

import { PluginText } from '../links/plugin-text';
import { textParts } from '../links/text-part';
import { useMeasures } from '../measures/use-measures';
import { useLocalize } from '../rule-engine/use-localize';
import { OptionPicker } from '../workflows/option-picker';
import { NpcChoiceHeader, NpcChoiceList, NpcSection } from './npc.styled';
import { openPicks } from './statblock-picks';

type NpcStatblockChoicesProps = {
  pack: PluginPack;
  offered: readonly StatblockChoice[];
  picks: StatblockPicks;
  onPick: (choiceId: string, options: string[]) => void;
};

export function OpenChoicesBadge({ count }: { count: number }) {
  const { t } = useLingui();

  return count > 0 ? <Badge tone={Tone.Warning}>{t`${count} open`}</Badge> : null;
}

export function NpcStatblockChoices({ pack, offered, picks, onPick }: NpcStatblockChoicesProps) {
  const localize = useLocalize();
  const { text } = useMeasures();

  return (
    <NpcChoiceList>
      {offered.map((choice) => {
        const label = text(localize(choice.label));

        return (
          <NpcSection key={choice.id} aria-label={label}>
            <NpcChoiceHeader>
              <Heading level={4} size={HeadingSize.Small}>
                {label}
              </Heading>
              <OpenChoicesBadge count={openPicks(choice, picks)} />
            </NpcChoiceHeader>
            {choice.description && (
              <Text size={TextSize.Small} color={TextColor.Secondary}>
                <PluginText>{text(localize(choice.description))}</PluginText>
              </Text>
            )}
            <OptionPicker
              label={label}
              pack={pack}
              count={{ min: choice.count, max: choice.count }}
              optional
              picked={picks[choice.id]?.options ?? []}
              options={choice.options.map((option) => ({
                id: option.id,
                label: text(localize(option.label)),
                description: textParts(option.description && text(localize(option.description))),
                status: { kind: 'open' },
              }))}
              onChange={(options) => onPick(choice.id, options)}
            />
          </NpcSection>
        );
      })}
    </NpcChoiceList>
  );
}
