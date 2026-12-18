import { useErrorToast } from '../feedback/use-error-toast';
import { EditableTitle } from '../titles/editable-title';
import { useRenameSessionMutation } from './use-rename-session-mutation';

type SessionTitleProps = {
  id: string;
  title: string;
  canEdit: boolean;
};

export function SessionTitle({ id, title, canEdit }: SessionTitleProps) {
  const showError = useErrorToast();
  const { execute } = useRenameSessionMutation();

  return (
    <EditableTitle
      title={title}
      canEdit={canEdit}
      onSave={(next) => void execute({ input: { id, title: next } }).catch(showError)}
    />
  );
}
