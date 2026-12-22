import { useLingui } from '@lingui/react/macro';
import { Copy, FilePlus2, Link2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import {
  Button,
  ButtonVariant,
  ChoiceCard,
  ChoiceCardGroup,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  Input,
} from '@lorewyrm/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { useLocale } from '../i18n/locale-provider';
import { NewStatblockForm } from './new-statblock-dialog.styled';
import { StatblockPicker } from './statblock-picker';
import { type StatblockSource, StatblockSourceKind } from './statblock-source';
import { useCopyCompendiumEntryToStatblockMutation } from './use-copy-compendium-entry-to-statblock-mutation';
import { useCreateStatblockMutation } from './use-create-statblock-mutation';
import type { EntrySearchScope } from './use-entry-search';

const StatblockStart = {
  Empty: 'empty' as StatblockStart,
  Copy: 'copy' as StatblockStart,
  Unique: 'unique' as StatblockStart,
};
type StatblockStart = 'empty' | 'copy' | 'unique';

export type NewStatblockDialogProps = {
  scope: EntrySearchScope;
  bases: ReadonlyArray<{ readonly id: string; readonly name: string }>;
  onOpenChange: (open: boolean) => void;
  onCreated: (id: string) => void;
};

export function NewStatblockDialog({ scope, bases, onOpenChange, onCreated }: NewStatblockDialogProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const showError = useErrorToast();
  const create = useCreateStatblockMutation();
  const copy = useCopyCompendiumEntryToStatblockMutation();
  const [start, setStart] = useState<StatblockStart>(StatblockStart.Empty);
  const [name, setName] = useState('');
  const [source, setSource] = useState<StatblockSource | null>(null);
  const isCopy = start === StatblockStart.Copy;
  const needsSource = start !== StatblockStart.Empty;
  const isReady = (isCopy || name.trim() !== '') && (!needsSource || source !== null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();

    try {
      if (isCopy) {
        const response = await copy.execute({
          campaignId: scope.campaignId,
          entryId: source!.id,
          name: name.trim() || null,
          locale,
        });
        onCreated(response.copyCompendiumEntryToStatblock.statblock!.id);
        return;
      }

      const base = needsSource ? source : null;
      const response = await create.execute({
        campaignId: scope.campaignId,
        name,
        baseEntryId: base?.kind === StatblockSourceKind.Entry ? base.id : null,
        baseStatblockId: base?.kind === StatblockSourceKind.Statblock ? base.id : null,
      });
      onCreated(response.createStatblock.statblock!.id);
    } catch (error) {
      showError(error);
    }
  };

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent closeLabel={t`Close`} aria-describedby={undefined}>
        <NewStatblockForm onSubmit={(event) => void submit(event)}>
          <DialogHeader>
            <DialogTitle>{t`New stat block`}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <ChoiceCardGroup
              aria-label={t`Start with`}
              value={start}
              onValueChange={(next) => {
                setStart(next as StatblockStart);
                setSource(null);
              }}
            >
              <ChoiceCard
                value={StatblockStart.Empty}
                icon={<FilePlus2 />}
                title={t`Empty`}
                description={t`Fill in every value yourself.`}
              />
              <ChoiceCard
                value={StatblockStart.Copy}
                icon={<Copy />}
                title={t`Copy of a monster`}
                description={t`Take over everything, then change it freely.`}
              />
              <ChoiceCard
                value={StatblockStart.Unique}
                icon={<Link2 />}
                title={t`Unique opponent`}
                description={t`Follows its base and stores only what differs.`}
              />
            </ChoiceCardGroup>
            <Field
              label={t`Name`}
              required={!isCopy}
              description={isCopy ? t`Leave it empty to keep the name of the monster.` : undefined}
            >
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                required={!isCopy}
                maxLength={120}
                placeholder={isCopy ? source?.name : undefined}
              />
            </Field>
            {needsSource && (
              <StatblockPicker
                key={start}
                {...scope}
                label={isCopy ? t`Search a monster` : t`Search the base`}
                statblocks={isCopy ? [] : bases}
                value={source}
                onChange={setSource}
              />
            )}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant={ButtonVariant.Ghost} onClick={() => onOpenChange(false)}>
              {t`Cancel`}
            </Button>
            <Button
              type="submit"
              variant={ButtonVariant.Primary}
              disabled={!isReady || create.isProcessing || copy.isProcessing}
            >
              {t`Create stat block`}
            </Button>
          </DialogFooter>
        </NewStatblockForm>
      </DialogContent>
    </Dialog>
  );
}
