import { describe, expect, it } from 'vitest';

import {
  addNote,
  canStepBack,
  currentScene,
  insertStep,
  lastSceneStep,
  type PathStep,
  previousScene,
  removeStep,
  scenesBefore,
  visit,
  visitedSceneIds,
} from './session-path';

const gate = { id: 'gate', name: 'The gate' };
const vault = { id: 'vault', name: 'The vault' };
const tower = { id: 'tower', name: 'The tower' };

const texts = (path: readonly PathStep[]) => path.map(({ scene, note }) => scene?.id ?? note);

describe('session path', () => {
  it('starts with the start scene of the plan, or with none', () => {
    expect(currentScene([], gate)?.id).toBe('gate');
    expect(currentScene([], null)).toBeNull();
    expect(previousScene([], gate)).toBeNull();
  });

  it('records the start scene before the first step to another scene', () => {
    const path = visit(addNote([], 'They are late'), gate, vault);

    expect(texts(path)).toEqual(['gate', 'They are late', 'vault']);
    expect(currentScene(path, gate)?.id).toBe('vault');
    expect(previousScene(path, gate)?.id).toBe('gate');
  });

  it('records a first scene that was picked without a start scene', () => {
    expect(texts(visit([], null, vault))).toEqual(['vault']);
  });

  it('does not record the current scene again', () => {
    const path = visit([], gate, vault);

    expect(visit(path, gate, vault)).toBe(path);
    expect(visit([], gate, gate)).toEqual([]);
  });

  it('goes back by one scene and keeps the notes', () => {
    const path = addNote(visit([], gate, vault), 'They bribed the guard');
    const { step, index } = lastSceneStep(path)!;
    const before = removeStep(path, index);

    expect(canStepBack(path)).toBe(true);
    expect(texts(before)).toEqual(['gate', 'They bribed the guard']);
    expect(currentScene(before, gate)?.id).toBe('gate');
    expect(canStepBack(before)).toBe(false);
    expect(texts(insertStep(before, index, step))).toEqual(texts(path));
  });

  it('ignores an empty note', () => {
    expect(addNote([], '  ')).toEqual([]);
    expect(texts(addNote([], ' A deal '))).toEqual(['A deal']);
  });

  it('knows the scenes that were played', () => {
    expect([...visitedSceneIds(visit([], gate, vault), gate)]).toEqual(['gate', 'vault']);
    expect([...visitedSceneIds([], gate)]).toEqual(['gate']);
  });

  it('lists the scenes that lead here with the taken one first', () => {
    const links = [
      { sourceId: 'gate', targetId: 'vault', condition: 'by day' },
      { sourceId: 'tower', targetId: 'vault', condition: null },
    ];

    expect(scenesBefore([gate, vault, tower], links, 'vault', 'tower')).toEqual([
      { ...tower, condition: null, isTaken: true },
      { ...gate, condition: 'by day', isTaken: false },
    ]);
  });
});
