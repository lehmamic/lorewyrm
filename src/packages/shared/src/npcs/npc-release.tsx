import { useLingui } from '@lingui/react/macro';

import { Field, Switch } from '@dm-tool/design-system';

import { useSetArticleReleaseMutation } from '../articles/use-set-article-release-mutation';
import { useErrorToast } from '../feedback/use-error-toast';

export type NpcReleaseProps = {
  articleId: string;
  isReleased: boolean;
  onChanged: () => void;
};

export function NpcRelease({ articleId, isReleased, onChanged }: NpcReleaseProps) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const { execute, isProcessing } = useSetArticleReleaseMutation();

  return (
    <Field
      label={t`Visible to players`}
      description={t`Players see everything except the secret, the stat block and the loot.`}
    >
      <Switch
        checked={isReleased}
        disabled={isProcessing}
        onCheckedChange={(next) => void execute({ id: articleId, isReleased: next }).then(onChanged).catch(showError)}
      />
    </Field>
  );
}
