import { useEffect, useRef, useState } from 'react';

import { type ImageGeneratorProps, toBase64 } from '@lorewyrm/shared';

import { AgentFailure, type AgentImageResult, type StudioAgentsApi } from '../../../preload/agent-api';

export type Picture = { file: File; url: string };

export type ImageRun =
  | { status: 'ready' }
  | { status: 'working'; isStopping: boolean }
  | { status: 'preview'; picture: Picture }
  | { status: 'failed'; failure: AgentFailure };

type OpenRun = { isStopped: boolean; isAnswered: boolean };

const fileNames: Record<ImageGeneratorProps['shape'], string> = {
  square: 'generated-avatar.png',
  wide: 'generated-cover.png',
};

async function outcomeOf(result: AgentImageResult, shape: ImageGeneratorProps['shape']): Promise<ImageRun> {
  if (result.failure !== null) {
    return { status: 'failed', failure: result.failure };
  }
  const file = new File([new Uint8Array(result.image)], fileNames[shape], { type: 'image/png' });
  return { status: 'preview', picture: { file, url: `data:image/png;base64,${await toBase64(file)}` } };
}

function cancelRun(jobs: StudioAgentsApi['jobs'], { isAnswered }: OpenRun) {
  if (!isAnswered) {
    void jobs.cancel();
  }
}

export function useImageRun(jobs: StudioAgentsApi['jobs'], shape: ImageGeneratorProps['shape']) {
  const [run, setRun] = useState<ImageRun>({ status: 'ready' });
  const ownRun = useRef<OpenRun | null>(null);

  async function start(prompt: string) {
    const current: OpenRun = { isStopped: false, isAnswered: false };
    ownRun.current = current;
    setRun({ status: 'working', isStopping: false });
    const outcome = await jobs
      .makeImage({ shape, prompt })
      .finally(() => (current.isAnswered = true))
      .then((result) => outcomeOf(result, shape))
      .catch((): ImageRun => ({ status: 'failed', failure: AgentFailure.Failed }));
    if (ownRun.current === current) {
      ownRun.current = null;
      setRun(current.isStopped ? { status: 'ready' } : outcome);
    }
  }

  function stop() {
    if (ownRun.current) {
      cancelRun(jobs, ownRun.current);
      ownRun.current.isStopped = true;
      setRun({ status: 'working', isStopping: true });
    }
  }

  useEffect(
    () => () => {
      if (ownRun.current) {
        cancelRun(jobs, ownRun.current);
        ownRun.current = null;
      }
    },
    [jobs],
  );

  return { run, start, stop };
}
