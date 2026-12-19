import { useCallback, useEffect, useRef, useState } from 'react';
import { useRelayEnvironment } from 'react-relay';

import { useErrorToast } from '../feedback/use-error-toast';
import { loadSceneLinks } from './load-scene-links';
import { replaceTransitions, type SceneLink, type SceneTransition, transitionsOf } from './scene-transitions';
import { useSetSceneTransitionsMutation } from './use-set-scene-transitions-mutation';

type TransitionChange = (transitions: readonly SceneTransition[]) => SceneTransition[];

export type ChangeTransitions = (sourceId: string, change: TransitionChange) => void;

export type RestoreTransition = (sourceId: string, transition: SceneTransition, position: number) => void;

const changeLinks = (links: readonly SceneLink[], sourceId: string, change: TransitionChange) =>
  replaceTransitions(links, sourceId, change(transitionsOf(links, sourceId)));

export type SceneEditing = {
  links: readonly SceneLink[];
  changeTransitions: ChangeTransitions;
  restoreTransition: RestoreTransition;
};

export function useSceneLinks(campaignId: string, base: readonly SceneLink[]): SceneEditing {
  const showError = useErrorToast();
  const environment = useRelayEnvironment();
  const { execute } = useSetSceneTransitionsMutation();
  const [override, setOverride] = useState<{ links: readonly SceneLink[]; until: readonly SceneLink[] | null } | null>(
    null,
  );
  const links = override && (override.until === null || override.until === base) ? override.links : base;
  const currentBase = useRef(base);
  const latest = useRef(links);
  const saved = useRef(links);
  const pending = useRef(0);
  const failures = useRef(0);
  const queue = useRef(Promise.resolve());

  useEffect(() => {
    currentBase.current = base;
  }, [base]);

  useEffect(() => {
    if (pending.current === 0) {
      latest.current = links;
      saved.current = links;
    }
  }, [links]);

  const enqueue = useCallback(
    (sourceId: string, change: TransitionChange, needsFreshLinks: boolean) => {
      const knownFailures = failures.current;
      const show = (next: readonly SceneLink[]) => {
        latest.current = next;
        setOverride({ links: next, until: null });
      };
      const save = async () => {
        if (needsFreshLinks) {
          saved.current = await loadSceneLinks(environment, campaignId);
        }
        const changed = changeLinks(saved.current, sourceId, change);
        await execute({ id: sourceId, transitions: transitionsOf(changed, sourceId) });
        saved.current = changed;
      };
      const reload = async () => {
        const loaded = await loadSceneLinks(environment, campaignId);
        if (pending.current === 1) {
          latest.current = loaded;
          saved.current = loaded;
          setOverride(null);
        }
      };

      pending.current += 1;
      show(changeLinks(latest.current, sourceId, change));
      queue.current = queue.current.then(async () => {
        try {
          if (failures.current === knownFailures) {
            await save();
          }
        } catch (error) {
          failures.current += 1;
          show(saved.current);
          showError(error);
        }
        if (pending.current === 1) {
          await reload().catch(() => setOverride({ links: latest.current, until: currentBase.current }));
        }
        pending.current -= 1;
      });
    },
    [campaignId, environment, execute, showError],
  );

  const changeTransitions = useCallback<ChangeTransitions>(
    (sourceId, change) => enqueue(sourceId, change, false),
    [enqueue],
  );

  const restoreTransition = useCallback<RestoreTransition>(
    (sourceId, transition, position) =>
      enqueue(
        sourceId,
        (current) =>
          current.some(({ targetId }) => targetId === transition.targetId)
            ? [...current]
            : [...current.slice(0, position), transition, ...current.slice(position)],
        true,
      ),
    [enqueue],
  );

  return { links, changeTransitions, restoreTransition };
}
