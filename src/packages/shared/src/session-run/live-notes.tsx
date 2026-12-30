import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { graphql, useFragment } from 'react-relay';

import {
  Field,
  MarkdownFieldMode,
  Text,
  TextColor,
  TextElement,
  TextSize,
  ToolPanelBody,
} from '@lorewyrm/design-system';

import { MarkdownInput } from '../markdown/markdown-input';
import { takesFocus } from '../side-tools/side-tool-elements';
import { SideToolHeader } from '../side-tools/side-tool-header';
import { SideToolId } from '../side-tools/side-tool-id';
import { useSideTools } from '../side-tools/side-tools-context';
import type { liveNotes_session$key } from './__generated__/liveNotes_session.graphql';
import { useSessionNotesActions, useSessionNotesState } from './session-notes-context';

function useWriteModeOnFocusRequest() {
  const { state, shown } = useSideTools();
  const [mode, setMode] = useState(MarkdownFieldMode.Write);
  const [seenRequests, setSeenRequests] = useState(state.focusRequests);

  // During render, so that the field is visible when the panel focuses it in the same commit
  if (state.focusRequests !== seenRequests) {
    setSeenRequests(state.focusRequests);
    if (shown?.toolId === SideToolId.Notes) {
      setMode(MarkdownFieldMode.Write);
    }
  }
  return [mode, setMode] as const;
}

function SessionNotes({ sessionRef }: { sessionRef: liveNotes_session$key }) {
  const { t } = useLingui();
  const { id, run } = useFragment(
    graphql`
      fragment liveNotes_session on Session {
        id
        run {
          notes
        }
      }
    `,
    sessionRef,
  );
  const draft = useSessionNotesState().drafts[id];
  const { write, flush } = useSessionNotesActions();
  const [mode, setMode] = useWriteModeOnFocusRequest();
  const hasFailed = draft?.state === 'failed';
  const status = !draft ? t`Saved` : hasFailed ? t`Not saved` : t`Saving…`;

  return (
    <>
      <SideToolHeader
        title={t`Live notes`}
        actions={
          <Text
            as={TextElement.Span}
            size={TextSize.Small}
            color={hasFailed ? TextColor.Danger : TextColor.Muted}
            role="status"
          >
            {status}
          </Text>
        }
      />
      <ToolPanelBody>
        <div {...takesFocus}>
          <Field label={t`Notes of this session`}>
            <MarkdownInput
              value={draft?.text ?? run?.notes ?? ''}
              onChange={(text) => write(id, text)}
              onBlur={flush}
              minRows={16}
              mode={mode}
              onModeChange={setMode}
            />
          </Field>
        </div>
      </ToolPanelBody>
    </>
  );
}

export function LiveNotesTool() {
  const { led } = useSessionNotesState();

  return led && <SessionNotes key={led.id} sessionRef={led.session} />;
}
