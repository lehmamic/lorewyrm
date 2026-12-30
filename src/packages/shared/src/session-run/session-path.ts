import type { RunTarget } from '../articles/run-target';
import { incomingScenes, type SceneLink } from '../articles/scene-transitions';

export type SceneRef = { id: string; name: string; searchTexts?: readonly string[] };

export type PathStep = {
  id: string | null;
  scene: (SceneRef & { isAvailable: boolean }) | null;
  note: string | null;
};

export type ScenePathStep = PathStep & { scene: NonNullable<PathStep['scene']> };

export type IncomingScene = { id: string; name: string; condition: string | null; isTaken: boolean };

const isSceneStep = (step: PathStep): step is ScenePathStep => step.scene !== null;

const sceneStepOf = ({ id, name }: SceneRef): ScenePathStep => ({
  id: null,
  scene: { id, name, isAvailable: true },
  note: null,
});

export function withStart(path: readonly PathStep[], start: SceneRef | null): readonly PathStep[] {
  return start && !path.some(isSceneStep) ? [sceneStepOf(start), ...path] : path;
}

export function currentScene(path: readonly PathStep[], start: SceneRef | null): ScenePathStep['scene'] | null {
  return withStart(path, start).findLast(isSceneStep)?.scene ?? null;
}

export function previousScene(path: readonly PathStep[], start: SceneRef | null): ScenePathStep['scene'] | null {
  return withStart(path, start).filter(isSceneStep).at(-2)?.scene ?? null;
}

export function visit(path: readonly PathStep[], start: SceneRef | null, scene: SceneRef): readonly PathStep[] {
  return currentScene(path, start)?.id === scene.id ? path : [...withStart(path, start), sceneStepOf(scene)];
}

export function visitOneOf(
  path: readonly PathStep[],
  start: SceneRef | null,
  { scene, sceneIds }: RunTarget,
): readonly PathStep[] {
  const current = currentScene(path, start);
  return current && sceneIds.has(current.id) ? path : visit(path, start, scene);
}

export function canStepBack(path: readonly PathStep[]): boolean {
  return path.filter(isSceneStep).length > 1;
}

export function lastSceneStep(path: readonly PathStep[]): { step: ScenePathStep; index: number } | null {
  const index = path.findLastIndex(isSceneStep);
  return index < 0 ? null : { step: path[index] as ScenePathStep, index };
}

export function addNote(path: readonly PathStep[], text: string): readonly PathStep[] {
  const note = text.trim();
  return note ? [...path, { id: null, scene: null, note }] : path;
}

export function removeStep(path: readonly PathStep[], index: number): readonly PathStep[] {
  return path.filter((_, position) => position !== index);
}

export function insertStep(path: readonly PathStep[], index: number, step: PathStep): readonly PathStep[] {
  return [...path.slice(0, index), step, ...path.slice(index)];
}

export function visitedSceneIds(path: readonly PathStep[], start: SceneRef | null): ReadonlySet<string> {
  return new Set(
    withStart(path, start)
      .filter(isSceneStep)
      .map(({ scene }) => scene.id),
  );
}

export function scenesBefore(
  scenes: readonly SceneRef[],
  links: readonly SceneLink[],
  sceneId: string,
  takenId: string | null,
): IncomingScene[] {
  return incomingScenes(scenes, links, sceneId)
    .map(({ scene, condition }) => ({ id: scene.id, name: scene.name, condition, isTaken: scene.id === takenId }))
    .sort((left, right) => Number(right.isTaken) - Number(left.isTaken));
}
