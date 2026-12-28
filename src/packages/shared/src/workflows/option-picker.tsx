import { Trans, useLingui } from '@lingui/react/macro';
import { Check } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Button,
  ButtonVariant,
  ChoiceCard,
  ChoiceCardGroup,
  ChoiceCheckCard,
  ControlSize,
  Input,
} from '@lorewyrm/design-system';
import type { PluginPack } from '@lorewyrm/plugin-api';

import { useFindAddition } from '../characters/additions-context';
import { EntryName } from '../links/entry-name';
import { PluginText } from '../links/plugin-text';
import { TextParts } from '../links/text-parts';
import { ChoiceActions, ChoiceColumns, ChoiceHint } from './choices/choice-field.styled';
import { OptionBonus } from './option-bonus';
import { OptionGroups } from './option-groups';
import { OptionMore } from './option-more';
import { PickerRoot, PickerStatus } from './option-picker.styled';
import { CardSections } from './option-row.styled';
import { lockedReasonOf, type OptionOrigin } from './option-view';
import { RecommendedMark } from './recommended-mark';
import type { StepOption } from './step-option';
import { useOptionConfirmation } from './use-option-confirmation';

// From this many options on a list gets a search and collapses once it is complete.
const longFrom = 13;

type OptionPickerProps = {
  label: string;
  options: StepOption[];
  picked: readonly string[];
  count: { min: number; max: number } | null;
  pack: PluginPack;
  optional?: boolean;
  startsOpen?: boolean;
  // The list closes with a pick: the arrow keys must not pick, and it never collapses to the picked one.
  closesOnPick?: boolean;
  extra?: (option: StepOption) => ReactNode;
  isWide?: (option: StepOption) => boolean;
  onChange: (ids: string[]) => void;
};

function Source({ owned: { origin, originEntryId } }: { owned: OptionOrigin }) {
  return originEntryId ? <EntryName entryId={originEntryId}>{origin}</EntryName> : <PluginText>{origin}</PluginText>;
}

function cardOf(option: StepOption, isPicked: boolean, addedBy: ReactNode, pack: PluginPack) {
  const { label, entryId, facts, description, owned, status, roll, recommended } = option;
  const source = addedBy ?? (owned && <Source owned={owned} />);
  const isTaken = status.kind === 'taken';
  return {
    title: entryId ? (
      <EntryName entryId={entryId} as="label">
        {label}
      </EntryName>
    ) : (
      label
    ),
    badge:
      recommended || roll?.proficiency ? (
        <>
          {recommended && <RecommendedMark pack={pack} from={recommended.from} />}
          {roll?.proficiency && <OptionBonus option={option} />}
        </>
      ) : undefined,
    facts: facts && (
      <PluginText self={entryId} isTermList>
        {facts}
      </PluginText>
    ),
    description: description && <TextParts parts={description} self={entryId} />,
    image: option.image,
    note:
      owned && !isTaken ? (
        isPicked ? (
          <Trans>You also get this from {source}</Trans>
        ) : (
          <Trans>You already have this from {source}</Trans>
        )
      ) : undefined,
    lockedReason: isTaken && owned ? <Trans>You already have this from {source}</Trans> : lockedReasonOf(status),
  };
}

export function OptionPicker({
  label,
  options,
  picked,
  count,
  pack,
  optional = false,
  startsOpen = false,
  closesOnPick = false,
  extra,
  isWide,
  onChange,
}: OptionPickerProps) {
  const { t } = useLingui();
  const findAddition = useFindAddition();
  const { ask, wrap } = useOptionConfirmation();
  const [search, setSearch] = useState('');
  const [isReopened, setIsReopened] = useState(startsOpen);
  const [isClosedOpen, setIsClosedOpen] = useState(false);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());

  const isSingle = count?.max === 1;
  const isLong = options.length >= longFrom;
  const chosen = picked.length;
  const isComplete = count !== null && chosen >= Math.max(count.max, 1);
  const isCollapsible =
    !closesOnPick && isLong && isComplete && picked.every((id) => options.some((option) => option.id === id));
  const isCollapsed = isCollapsible && !isReopened;
  const term = isCollapsed || !isLong ? '' : search.trim().toLowerCase();
  const matches = (option: StepOption) =>
    `${option.label} ${option.facts ?? ''} ${option.group?.label ?? ''}`.toLowerCase().includes(term);
  const isShown = (option: StepOption) => (isCollapsed ? picked.includes(option.id) : matches(option));
  const offered = options.filter(({ status }) => status.kind !== 'unavailable');
  const closed = options.filter(({ status }) => status.kind === 'unavailable');
  const closedCount = closed.length;
  const hasClosedHits = term !== '' && closed.some(matches);
  const showsClosed = closedCount > 0 && !isCollapsed && (term === '' || hasClosedHits);
  const isClosedShown = isClosedOpen || hasClosedHits || offered.length === 0;

  const toggle = (option: StepOption) =>
    picked.includes(option.id)
      ? onChange(picked.filter((id) => id !== option.id))
      : ask(option.confirm, () => onChange([...picked, option.id]));
  const toggleMore = (id: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (!next.delete(id)) {
        next.add(id);
      }
      return next;
    });

  // The origin of an addition is a sentence of its own, inside another sentence it needs a name.
  const addedBy = ({ id, owned }: StepOption) => {
    const addition = findAddition(id);
    if (!addition || owned?.origin !== addition.origin) {
      return undefined;
    }
    return addition.isFromGameMaster ? t`the game master` : t`the owner`;
  };
  const card = (option: StepOption) => {
    const isPicked = picked.includes(option.id);
    const isOpen = expanded.has(option.id);
    const added = extra?.(option);
    const footer = (option.more || added) && (
      <>
        {option.more && (
          <OptionMore
            option={{ ...option, more: option.more }}
            pack={pack}
            isOpen={isOpen}
            onToggle={() => toggleMore(option.id)}
          />
        )}
        {added}
      </>
    );
    const shared = { ...cardOf(option, isPicked, addedBy(option), pack), footer, isWide: isOpen || isWide?.(option) };
    if (isSingle) {
      return (
        <ChoiceCard
          key={option.id}
          value={option.id}
          choosesOnFocus={!closesOnPick && !option.confirm && !isLong}
          {...shared}
        />
      );
    }
    const isFull = count !== null && chosen >= count.max;
    return (
      <ChoiceCheckCard
        key={option.id}
        checked={isPicked}
        disabled={!isPicked && option.status.kind === 'open' && isFull}
        onCheckedChange={() => toggle(option)}
        {...shared}
      />
    );
  };

  const sections = (
    <CardSections>
      <OptionGroups options={offered} known={options} label={label} picked={picked} isShown={isShown}>
        {(shown) => <ChoiceColumns>{shown.map(card)}</ChoiceColumns>}
      </OptionGroups>
      {showsClosed && (
        <Accordion
          type="single"
          collapsible
          value={isClosedShown ? 'closed' : ''}
          onValueChange={(value) => setIsClosedOpen(value !== '')}
        >
          <AccordionItem value="closed">
            <AccordionTrigger>{t`Not available (${closedCount})`}</AccordionTrigger>
            <AccordionContent>
              <ChoiceColumns>{closed.filter(matches).map(card)}</ChoiceColumns>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      )}
    </CardSections>
  );

  const status = () => {
    if (count === null) {
      return null;
    }
    const { min, max } = count;
    if (min !== max) {
      return <span>{t`${chosen} chosen, ${min} to ${max} possible`}</span>;
    }
    return chosen === 0 ? (
      <span>{t`Choose ${max}`}</span>
    ) : (
      <span>
        {chosen === max && <Check aria-hidden />}
        {t`${chosen} of ${max} chosen`}
      </span>
    );
  };
  const isClearable = isSingle && chosen > 0 && (count.min === 0 || optional);

  return wrap(
    <PickerRoot>
      {count && (
        <PickerStatus aria-live="polite">
          {status()}
          {count.max > 1 && chosen >= count.max && <span>{t`To swap, remove one first.`}</span>}
        </PickerStatus>
      )}
      {isLong && !isCollapsed && (
        <Input
          type="search"
          aria-label={t`Search in ${label}`}
          placeholder={t`Search`}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      )}
      {term !== '' && !options.some(matches) && <ChoiceHint role="status">{t`Nothing found`}</ChoiceHint>}
      {isSingle ? (
        <ChoiceCardGroup
          aria-label={label}
          value={picked[0] ?? ''}
          onValueChange={(id) => ask(options.find((option) => option.id === id)?.confirm, () => onChange([id]))}
        >
          {sections}
        </ChoiceCardGroup>
      ) : (
        sections
      )}
      {(isCollapsible || isClearable) && (
        <ChoiceActions>
          {isCollapsible && (
            <Button
              type="button"
              variant={ButtonVariant.Ghost}
              size={ControlSize.Small}
              onClick={() => {
                setSearch('');
                setIsReopened(isCollapsed);
              }}
            >
              {isCollapsed ? t`Change selection` : t`Done`}
            </Button>
          )}
          {isClearable && (
            <Button type="button" variant={ButtonVariant.Ghost} size={ControlSize.Small} onClick={() => onChange([])}>
              {t`Clear the selection`}
            </Button>
          )}
        </ChoiceActions>
      )}
    </PickerRoot>,
  );
}
