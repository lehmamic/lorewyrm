import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';

import {
  Button,
  ButtonVariant,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@lorewyrm/design-system';

import { isRhythmValid, type RhythmDraft, toRhythmInput } from '../campaigns/rhythm-draft';
import { RhythmEditor } from '../campaigns/rhythm-editor';
import { useChangeCampaignRhythmMutation } from '../campaigns/use-change-campaign-rhythm-mutation';
import { useErrorToast } from '../feedback/use-error-toast';

type RhythmDialogProps = {
  campaignId: string;
  rhythm: RhythmDraft;
  onClose: () => void;
  onSaved: () => void;
};

export function RhythmDialog({ campaignId, rhythm, onClose, onSaved }: RhythmDialogProps) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const { execute, isProcessing } = useChangeCampaignRhythmMutation();
  const [draft, setDraft] = useState(rhythm);

  const save = () => {
    execute({ id: campaignId, rhythm: toRhythmInput(draft) }).then(onSaved, showError);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={t`Close`}>
        <DialogHeader>
          <DialogTitle>{t`Rhythm`}</DialogTitle>
          <DialogDescription>{t`Free dates and date polls follow this rhythm.`}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <RhythmEditor value={draft} onChange={setDraft} />
        </DialogBody>
        <DialogFooter>
          <Button onClick={onClose}>{t`Cancel`}</Button>
          <Button
            variant={ButtonVariant.Primary}
            isLoading={isProcessing}
            disabled={!isRhythmValid(draft)}
            onClick={save}
          >
            {t`Save`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
