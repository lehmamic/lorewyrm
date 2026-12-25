import { useLingui } from '@lingui/react/macro';
import { useEffect, useRef, useState } from 'react';

import {
  Alert,
  Button,
  ButtonVariant,
  DialogBody,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  Spinner,
  Textarea,
  Tone,
} from '@lorewyrm/design-system';
import type { ImageGeneratorProps } from '@lorewyrm/shared';

import { maximumPromptLength } from '../../../preload/agent-api';
import { useAgentState, useAgentStore } from '../agent/agent-store-context';
import { useFailureText } from '../agent/use-agent-texts';
import { Note, PictureFrame, PreviewTitle, Progress } from './studio-image-generator.styled';
import { useImageRun } from './use-image-run';
import { useUnavailableText } from './use-unavailable-text';

const promptRows = 6;

export function StudioImageGenerator({ shape, initialPrompt, onAccept, onClose }: ImageGeneratorProps) {
  const { t } = useLingui();
  const store = useAgentStore();
  const { view } = useAgentState();
  const failureText = useFailureText();
  const unavailableText = useUnavailableText();
  const { run, start, stop } = useImageRun(store.api.jobs, shape);
  const [prompt, setPrompt] = useState(initialPrompt);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const stopRef = useRef<HTMLButtonElement>(null);
  const previewRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const targets = { ready: promptRef, failed: promptRef, working: stopRef, preview: previewRef };
    targets[run.status].current?.focus();
  }, [run.status]);

  const isWorking = run.status === 'working';
  const agent = view?.agents.find(({ id }) => id === view.imageAgentId);
  const label = agent?.label;
  const unavailable = unavailableText(view);
  const excess = prompt.length - maximumPromptLength;
  const promptError =
    prompt.trim() === ''
      ? t`Write what the picture should show.`
      : excess > 0
        ? t`The prompt is too long. Remove ${excess} characters.`
        : null;
  const canStart = unavailable === null && promptError === null;
  const create = () => void start(prompt);

  return (
    <>
      <DialogHeader>
        <DialogTitle>{shape === 'square' ? t`Generate avatar` : t`Generate cover`}</DialogTitle>
        <DialogDescription>{t`Check the prompt, then let your agent make the picture.`}</DialogDescription>
      </DialogHeader>
      <DialogBody>
        {!isWorking && unavailable !== null && <Alert tone={Tone.Info} description={unavailable} />}
        {run.status === 'failed' && <Alert tone={Tone.Warning} description={failureText(run.failure)} />}
        {run.status === 'preview' && (
          <>
            <PreviewTitle ref={previewRef} tabIndex={-1}>
              {t`Preview`}
            </PreviewTitle>
            <PictureFrame $isWide={shape === 'wide'}>
              <img src={run.picture.url} alt={shape === 'square' ? t`Generated avatar` : t`Generated cover`} />
            </PictureFrame>
          </>
        )}
        <Progress role="status">
          {isWorking && (
            <>
              <Spinner />
              {t`The agent is making the picture. This can take a few minutes.`}
            </>
          )}
        </Progress>
        <Field label={t`Prompt`} error={promptError}>
          <Textarea
            ref={promptRef}
            autoResize
            minRows={promptRows}
            value={prompt}
            readOnly={isWorking}
            onChange={(event) => setPrompt(event.target.value)}
          />
        </Field>
        {label && <Note>{t`${label} makes the picture. It counts against your account.`}</Note>}
      </DialogBody>
      <DialogFooter>
        {run.status === 'preview' ? (
          <>
            <Button variant={ButtonVariant.Ghost} onClick={onClose}>
              {t`Discard`}
            </Button>
            <Button disabled={!canStart} onClick={create}>
              {t`Again`}
            </Button>
            <Button variant={ButtonVariant.Primary} onClick={() => onAccept(run.picture.file)}>
              {t`Accept`}
            </Button>
          </>
        ) : isWorking ? (
          <Button ref={stopRef} disabled={run.isStopping} onClick={stop}>
            {t`Stop`}
          </Button>
        ) : (
          <>
            <Button variant={ButtonVariant.Ghost} onClick={onClose}>
              {t`Back`}
            </Button>
            <Button variant={ButtonVariant.Primary} disabled={!canStart} onClick={create}>
              {t`Create picture`}
            </Button>
          </>
        )}
      </DialogFooter>
    </>
  );
}
