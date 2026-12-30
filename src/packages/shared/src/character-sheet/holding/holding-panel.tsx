import { useLingui } from '@lingui/react/macro';
import { CalendarCheck, CalendarPlus, Plus } from 'lucide-react';
import { type ReactNode, useId, useRef } from 'react';

import {
  Alert,
  Badge,
  Button,
  ButtonVariant,
  HeadingSize,
  Text,
  TextColor,
  TextSize,
  Tone,
} from '@lorewyrm/design-system';
import type { FacilitySize, HeldFacility, PluginPack } from '@lorewyrm/plugin-api';

import { useMeasures } from '../../measures/use-measures';
import { HeaderLineHeading } from '../../plugin-display/header-line.styled';
import { OfferStatus } from '../../rule-engine/rule-entries/use-offered-entries';
import { WorkList } from '../crafting/crafting.styled';
import type { ItemsContent } from '../sheet-content';
import { useSheetPlay } from '../sheet-play';
import type { SheetSectionLevel } from '../sheet-section';
import { SectionRoot } from '../sheet-section.styled';
import { EnlargeDialog } from './enlarge-dialog';
import { EventRoll } from './event-roll';
import { limitUses, nextSize } from './facility-checks';
import { FacilityDialog } from './facility-dialog';
import { FacilityRow } from './facility-row';
import { ButtonRow, HoldingRoot, LimitList, TurnBar, TurnText } from './holding.styled';
import { useHoldingAccess } from './holding-access';
import { removeFacility } from './holding-patches';
import { dueTurns, facilitiesOf, nextTurn, takenTurns } from './holding-state';
import { TurnDialog } from './turn-dialog';
import { TurnHistory } from './turn-history';
import type { AskedHolding } from './use-holding';
import { useHoldingTexts } from './use-holding-texts';

// What is enlarged stays as it was opened, the change shows on the sheet before it is saved.
type EnlargeState = { kind: 'enlarge'; id: string; facility: HeldFacility; size: FacilitySize };

export type HoldingDialogState = { kind: 'add' } | { kind: 'replace'; id: string } | EnlargeState | { kind: 'turn' };

type HoldingPanelProps = {
  asked: AskedHolding;
  pack: PluginPack;
  content: ItemsContent;
  level: SheetSectionLevel;
  dialog: HoldingDialogState | null;
  onDialogChange: (dialog: HoldingDialogState | null) => void;
  onCall: () => void;
};

export function HoldingPanel({ asked, pack, content, level, dialog, onDialogChange, onCall }: HoldingPanelProps) {
  const { holding, terms, status, retry } = asked;
  const { t } = useLingui();
  const measures = useMeasures();
  const texts = useHoldingTexts(holding, content.find);
  const play = useSheetPlay();
  const { mayCall, partners } = useHoldingAccess();
  const addRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const lockId = useId();

  const { play: values } = content.character;
  const facilities = facilitiesOf(values);
  const due = dueTurns(values);
  const number = nextTurn(values);
  const turns = takenTurns(values);
  const isFrozen = play?.isFrozen ?? false;

  const open = (next: HoldingDialogState) => {
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    onDialogChange(next);
  };
  const close = () => onDialogChange(null);
  const returnFocus = () => (openerRef.current?.isConnected ? openerRef.current : addRef.current)?.focus();
  const remove = (id: string, copy: string) => {
    (addRef.current ?? rootRef.current)?.focus();
    const { patch, undoPatch } = removeFacility(values, id);
    void play?.changeWithUndo({ title: t`${copy} removed`, patch, undoPatch });
  };

  const names = Object.values(facilities).map(({ entry }) => entry);
  const rows = Object.entries(facilities).map(([id, facility], index) => {
    const alike = names.filter((entry) => entry === facility.entry).length;
    const copyNumber = names.slice(0, index + 1).filter((entry) => entry === facility.entry).length;
    const name = texts.entryName(facility.entry);
    const known = terms?.facilities[facility.entry];
    const larger = known && !facility.build ? nextSize(known, facility.size.id) : null;
    const missing = (known?.requirements ?? []).filter(({ met }) => !met).map(({ text }) => measures.text(text));
    return {
      id,
      facility,
      copy: alike > 1 ? t`${name}, ${copyNumber} of ${alike}` : name,
      larger,
      notes:
        terms && !known
          ? [t`The rules of this facility are not available.`]
          : missing.map((reason) => t`Missing: ${reason}`),
    };
  });
  const limits = terms ? limitUses(terms, facilities) : [];

  const section = (label: string, children: ReactNode) => (
    <SectionRoot aria-label={label}>
      <HeaderLineHeading level={level} size={HeadingSize.Small}>
        {label}
      </HeaderLineHeading>
      {children}
    </SectionRoot>
  );

  return (
    <HoldingRoot ref={rootRef} tabIndex={-1}>
      {status === OfferStatus.Failed && (
        <Alert
          tone={Tone.Danger}
          title={t`The rule system could not answer`}
          action={<Button onClick={retry}>{t`Try again`}</Button>}
        />
      )}
      {status === OfferStatus.Ready && !terms && (
        <Alert tone={Tone.Info} title={t`The rules offer this character nothing here at the moment`} />
      )}
      {isFrozen && (
        <Text id={lockId} size={TextSize.Small} color={TextColor.Muted}>
          {t`Changes are locked until the character is up to date again.`}
        </Text>
      )}
      <TurnBar>
        <TurnText>
          <Text>{due > 0 ? t`Turn ${number} is due` : t`No turn is due`}</Text>
          <Text size={TextSize.Small} color={TextColor.Muted}>
            {due > 1
              ? t`${due} turns are waiting.`
              : due === 0 && !mayCall
                ? t`The game master calls the next turn.`
                : terms && t`A turn lasts ${texts.days(terms.turnDays)}.`}
          </Text>
        </TurnText>
        {play && terms && (
          <ButtonRow>
            {mayCall && (
              <Button
                variant={due > 0 ? ButtonVariant.Ghost : ButtonVariant.Secondary}
                iconStart={<CalendarPlus aria-hidden />}
                disabled={isFrozen}
                onClick={onCall}
              >
                {t`Call a turn`}
              </Button>
            )}
            {due > 0 && (
              <Button
                variant={ButtonVariant.Primary}
                iconStart={<CalendarCheck aria-hidden />}
                disabled={isFrozen}
                onClick={() => open({ kind: 'turn' })}
              >
                {t`Take the turn`}
              </Button>
            )}
          </ButtonRow>
        )}
      </TurnBar>
      {section(
        t`Facilities`,
        <>
          {limits.length > 0 && (
            <LimitList aria-label={t`Limits`}>
              {limits.map(({ id, label, used, max }) => (
                <li key={id}>
                  <Badge tone={used > max ? Tone.Warning : Tone.Neutral}>
                    {t`${measures.text(label)}: ${used} of ${max}`}
                  </Badge>
                </li>
              ))}
            </LimitList>
          )}
          {rows.length === 0 ? (
            <Text size={TextSize.Small} color={TextColor.Muted}>
              {t`There is no facility yet.`}
            </Text>
          ) : (
            <WorkList aria-label={t`Facilities`}>
              {rows.map(({ id, facility, copy, larger, notes }) => (
                <FacilityRow
                  key={id}
                  id={id}
                  facility={facility}
                  copy={copy}
                  texts={texts}
                  notes={notes}
                  actions={
                    play && {
                      isFrozen,
                      onEnlarge: larger && (() => open({ kind: 'enlarge', id, facility, size: larger })),
                      onReplace: terms && (() => open({ kind: 'replace', id })),
                      onRemove: () => remove(id, copy),
                    }
                  }
                />
              ))}
            </WorkList>
          )}
          {play && terms && (
            <ButtonRow>
              <Button
                ref={addRef}
                variant={ButtonVariant.Secondary}
                iconStart={<Plus aria-hidden />}
                disabled={isFrozen}
                onClick={() => open({ kind: 'add' })}
              >
                {t`Add a facility`}
              </Button>
            </ButtonRow>
          )}
        </>,
      )}
      {partners?.(level)}
      {section(
        t`Turns`,
        <TurnHistory
          label={t`Taken turns`}
          turns={turns}
          texts={texts}
          eventAction={play && terms?.events && <EventRoll tables={terms.events} content={content} play={play} />}
        />,
      )}
      {terms && (dialog?.kind === 'add' || dialog?.kind === 'replace') && (
        <FacilityDialog
          pack={pack}
          holding={holding}
          terms={terms}
          content={content}
          texts={texts}
          replaces={dialog.kind === 'replace' ? dialog.id : null}
          onClose={close}
          onReturnFocus={returnFocus}
        />
      )}
      {dialog?.kind === 'enlarge' && (
        <EnlargeDialog
          holding={holding}
          content={content}
          texts={texts}
          id={dialog.id}
          facility={dialog.facility}
          size={dialog.size}
          onClose={close}
          onReturnFocus={returnFocus}
        />
      )}
      {terms && dialog?.kind === 'turn' && (
        <TurnDialog
          holding={holding}
          terms={terms}
          content={content}
          texts={texts}
          onClose={close}
          onReturnFocus={returnFocus}
        />
      )}
    </HoldingRoot>
  );
}
