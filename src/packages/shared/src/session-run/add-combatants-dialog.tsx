import { useLingui } from '@lingui/react/macro';
import { UserPlus } from 'lucide-react';
import { useState } from 'react';

import {
  Button,
  ButtonVariant,
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@lorewyrm/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { useLocale } from '../i18n/locale-provider';
import { addedInputOf, type AddedRow, type LineUpCharacter } from './line-up';
import { LineUpSections } from './line-up.styled';
import { LineUpCharacters } from './line-up-characters';
import { LineUpCombatants } from './line-up-combatants';
import { useAddSessionFightersMutation } from './use-add-session-fighters-mutation';
import { type LineUpSources, useRefreshLineUp } from './use-line-up-sources';
import type { FightState } from './use-session-fights';

type AddCombatantsProps = {
  sessionId: string;
  encounterId: string;
  party: readonly LineUpCharacter[];
  sources: LineUpSources;
  state: FightState;
};

function AddCombatantsForm({
  sessionId,
  encounterId,
  party,
  sources,
  state: { fight, write, isSaving },
  onAdded,
}: AddCombatantsProps & { onAdded: () => void }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const showError = useErrorToast();
  const { execute } = useAddSessionFightersMutation();
  const [chosenIds, setChosenIds] = useState<readonly string[]>([]);
  const [added, setAdded] = useState<readonly AddedRow[]>([]);
  useRefreshLineUp(sources.scope.campaignId, encounterId);
  const missing = party.filter(
    ({ characterId }) => !fight.fighters.some((fighter) => fighter.characterId === characterId),
  );
  const characterIds = missing.map(({ characterId }) => characterId).filter((id) => chosenIds.includes(id));
  const combatants = addedInputOf(added);

  const submit = async () => {
    try {
      await write(() => execute({ input: { id: sessionId, encounterId, characterIds, combatants, locale } }));
      onAdded();
    } catch (error) {
      showError(error);
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t`Add combatants`}</DialogTitle>
        <DialogDescription>{t`They join this fight only. The encounter stays as it is.`}</DialogDescription>
      </DialogHeader>
      <DialogBody>
        <LineUpSections>
          <LineUpCharacters
            characters={missing}
            chosenIds={characterIds}
            onChange={setChosenIds}
            emptyText={
              party.length === 0
                ? t`No finished character belongs to this campaign yet.`
                : t`Every character is in the fight already.`
            }
          />
          <LineUpCombatants
            sources={sources}
            takenNpcIds={new Set(fight.fighters.map(({ npcId }) => npcId))}
            added={added}
            onAddedChange={setAdded}
            emptyText={t`Equal monsters join the group that is there already.`}
          />
        </LineUpSections>
      </DialogBody>
      <DialogFooter>
        <DialogClose asChild>
          <Button variant={ButtonVariant.Ghost}>{t`Cancel`}</Button>
        </DialogClose>
        <Button
          variant={ButtonVariant.Primary}
          disabled={isSaving || characterIds.length + combatants.length === 0}
          onClick={() => void submit()}
        >
          {t`Add to the fight`}
        </Button>
      </DialogFooter>
    </>
  );
}

export function AddCombatantsDialog(props: AddCombatantsProps) {
  const { t } = useLingui();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button iconStart={<UserPlus aria-hidden />} disabled={props.state.isSaving && !isOpen}>
          {t`Add combatants`}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={t`Close`}>
        <AddCombatantsForm {...props} onAdded={() => setIsOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
