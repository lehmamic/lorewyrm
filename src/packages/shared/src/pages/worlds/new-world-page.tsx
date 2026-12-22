import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { useNavigate } from 'react-router';

import { Button, ButtonVariant, ContentWidth } from '@lorewyrm/design-system';

import { useAnnounceUnsavedDraft } from '../../app-steering/unsaved-input-context';
import { useErrorToast } from '../../feedback/use-error-toast';
import { worldPath } from '../../routing/app-path';
import { firstActiveRuleSystem } from '../../rule-systems/rule-system-option';
import { useCreateWorldMutation } from '../../worlds/use-create-world-mutation';
import { emptyWorldDraft, isWorldDraftValid, toWorldDraftInput } from '../../worlds/world-draft';
import { WorldForm } from '../../worlds/world-form';
import { FormActions, FormStack } from '../form-actions.styled';
import { Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { newWorldPageQuery } from './__generated__/newWorldPageQuery.graphql';

function NewWorldForm() {
  const { t } = useLingui();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const createWorld = useCreateWorldMutation();
  const data = useLazyLoadQuery<newWorldPageQuery>(
    graphql`
      query newWorldPageQuery {
        ruleSystems {
          id
          name
          status
          officialSettings
        }
      }
    `,
    {},
  );
  const [draft, setDraft] = useState(() => emptyWorldDraft(firstActiveRuleSystem(data.ruleSystems)));
  useAnnounceUnsavedDraft(draft);

  const submit = async () => {
    try {
      const response = await createWorld.execute({ world: toWorldDraftInput(draft) });
      const id = response.createWorld.world?.id;

      if (id) {
        void navigate(worldPath(id));
      }
    } catch (error) {
      showError(error);
    }
  };

  return (
    <FormStack>
      <WorldForm value={draft} onChange={setDraft} ruleSystems={data.ruleSystems} />
      <FormActions>
        <Button
          variant={ButtonVariant.Primary}
          disabled={!isWorldDraftValid(draft)}
          isLoading={createWorld.isProcessing}
          onClick={() => void submit()}
        >
          {t`Create world`}
        </Button>
      </FormActions>
    </FormStack>
  );
}

export function NewWorldPage() {
  const { t } = useLingui();

  return (
    <Page
      width={ContentWidth.Form}
      title={t`New world`}
      description={t`Build your own world or play in an official setting.`}
    >
      <PageQueryBoundary>
        <NewWorldForm />
      </PageQueryBoundary>
    </Page>
  );
}
