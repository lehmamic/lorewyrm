import { useLingui } from '@lingui/react/macro';

import { Alert, Button, Tone } from '@dm-tool/design-system';

import { LockedList } from './locked-options-alert.styled';
import type { LockedOption } from './use-locked-options';

type LockedOptionsAlertProps = {
  options: readonly LockedOption[];
  onReplace?: () => void;
  isProcessing?: boolean;
};

export function LockedOptionsAlert({ options, onReplace, isProcessing }: LockedOptionsAlertProps) {
  const { t } = useLingui();
  const chosen = options.filter(({ isChosen }) => isChosen);
  const named = chosen.length > 0 ? chosen : options;

  if (options.length === 0) {
    return null;
  }
  return (
    <Alert
      tone={Tone.Warning}
      role="status"
      title={t`Some options of this character are not available here`}
      description={
        chosen.length > 0
          ? t`You can go on playing with the last calculated values. Level-up and other changes are locked until the book is open again or the option is replaced.`
          : t`You can go on playing with the last calculated values. They are calculated again when the book is open.`
      }
      action={
        chosen.length > 0 &&
        onReplace && (
          <Button disabled={isProcessing} onClick={onReplace}>
            {t`Replace option`}
          </Button>
        )
      }
    >
      <LockedList>
        {named.map(({ entryId, name, books }) => {
          const list = books.join(', ');
          return <li key={entryId}>{books.length > 0 ? t`${name} from ${list}` : name}</li>;
        })}
      </LockedList>
    </Alert>
  );
}
