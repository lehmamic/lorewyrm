import { Trans, useLingui } from '@lingui/react/macro';
import { Check } from 'lucide-react';
import { Fragment, type ReactNode, useState } from 'react';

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
import { numberedPicks, type PluginPack } from '@lorewyrm/plugin-api';

import { useFindAddition } from '../characters/additions-context';
import { countOf } from '../features/pick-counts';
import { EntryName } from '../links/entry-name';
import { PluginText } from '../links/plugin-text';
import type { TextPart } from '../links/text-part';
import { TextParts } from '../links/text-parts';
import { ChoiceActions, ChoiceColumns, ChoiceHint } from './choices/choice-field.styled';
import { OptionBonus } from './option-bonus';
import { OptionGroups } from './option-groups';
import { OptionMore } from './option-more';
import { PickerRoot, PickerStatus } from './option-picker.styled';
import { CardSections } from './option-row.styled';
import { lockedReasonOf, type OptionOrigin } from './option-view';
import { withPickNumber } from './pick-number';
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
  // Picks of an earlier level that cannot be taken back.
  staying?: readonly string[];
  startsOpen?: boolean;
  // The list closes with a pick: the arrow keys must not pick, and it never collapses to the picked one.
  closesOnPick?: boolean;
  extra?: (option: StepOption) => ReactNode;
  isWide?: (option: StepOption) => boolean;
  // What the player chose for one of several picks of an option.
  answersOf?: (index: number) => TextPart[];
  // removed is the place of the pick that goes, an option can stand there more than once.
  onChange: (ids: string[], removed?: number) => void;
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

function furtherCardOf({ label, entryId }: StepOption, pick: number, isPicked: boolean, answers: readonly TextPart[]) {
  const name = withPickNumber(label, pick);
  return {
    title: entryId ? (
      <EntryName entryId={entryId} as="label">
        {name}
      </EntryName>
    ) : (
      name
    ),
    description: isPicked ? (
      answers.length > 0 && <TextParts parts={answers} self={entryId} />
    ) : (
      <Trans>Choose this once more</Trans>
    ),
  };
}

export function OptionPicker({
  label,
  options,
  picked,
  count,
  pack,
  optional = false,
  staying = [],
  startsOpen = false,
  closesOnPick = false,
  extra,
  isWide,
  answersOf,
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

  const places = numberedPicks(picked);
  const placeOf = (option: StepOption, pick: number) =>
    places.findIndex((place) => place.id === option.id && place.pick === pick);
  const toggle = (option: StepOption, pick: number) => {
    const place = placeOf(option, pick);
    if (place < 0) {
      ask(pick > 1 ? option.further?.confirm : option.confirm, () => onChange([...picked, option.id]));
      return;
    }
    onChange(
      picked.filter((_, index) => index !== place),
      place,
    );
  };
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
  const isFull = count !== null && chosen >= count.max;
  const stays = (id: string, pick: number) =>
    pick <= countOf(staying, id) ? t`You chose this earlier, it stays` : undefined;
  const furtherCards = (option: StepOption) => {
    const picks = countOf(picked, option.id);
    const shown = picks + (option.further && !isFull && !isCollapsed ? 1 : 0);
    return Array.from({ length: Math.max(0, shown - 1) }, (_, index) => {
      const pick = index + 2;
      const isPicked = pick <= picks;
      const answers = isPicked ? (answersOf?.(placeOf(option, pick)) ?? []) : [];
      return (
        <ChoiceCheckCard
          key={`${option.id}@${pick}`}
          checked={isPicked}
          onCheckedChange={() => toggle(option, pick)}
          {...furtherCardOf(option, pick, isPicked, answers)}
          lockedReason={stays(option.id, pick)}
        />
      );
    });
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
    const answers = countOf(picked, option.id) > 1 ? (answersOf?.(placeOf(option, 1)) ?? []) : [];
    return (
      <Fragment key={option.id}>
        <ChoiceCheckCard
          checked={isPicked}
          disabled={!isPicked && option.status.kind === 'open' && isFull}
          onCheckedChange={() => toggle(option, 1)}
          {...shared}
          lockedReason={stays(option.id, 1) ?? shared.lockedReason}
          note={answers.length > 0 ? <TextParts parts={answers} self={option.entryId} /> : shared.note}
        />
        {furtherCards(option)}
      </Fragment>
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
