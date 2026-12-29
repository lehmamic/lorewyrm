import {
  type AppCommand,
  AppCommandError,
  AppCommandErrorKind,
  AppCommandOrigin,
  type AppCommandParameters,
  type AppCommands,
  AppCommandSearchKind,
  AppCommandSection,
  type AppCommandValues,
} from '../app-commands';
import { matchCandidate } from '../command-bar/rank-hits';
import type { LinkKind } from '../links/link-kind';
import type { CurrentView } from '../routing/use-current-view';

export const maxSteeringHits = 20;

const minQueryLength = 2;

export type AppSteeringView = CurrentView & {
  openEntry: { kind: LinkKind; id: string; title: string | null } | null;
  hasUnsavedInput: boolean;
};

export type AppSteeringCommand = {
  id: string;
  title: string;
  parameters: AppCommandParameters;
  isSearchable: boolean;
};

export type AppSteeringHit = {
  commandId: string;
  title: string;
  description?: string;
  parameters: AppCommandValues;
};

export type AppSteeringSearch = { hits: AppSteeringHit[]; total: number; hasFailed: boolean };

export type AppSteering = {
  view: () => AppSteeringView;
  list: () => AppSteeringCommand[];
  search: (text: string, commandId?: string) => Promise<AppSteeringSearch>;
  run: (id: string, parameters?: AppCommandValues) => Promise<void>;
};

export type AppSteeringOptions = {
  appCommands: AppCommands;
  view: () => AppSteeringView;
  allows: (command: AppCommand) => boolean;
};

type ScoredHit = { hit: AppSteeringHit; score: number };

type FoundHits = { scored: ScoredHit[]; notLoaded: number };

async function findHits({ id, search }: AppCommand, text: string): Promise<FoundHits> {
  if (!search || (search.kind === AppCommandSearchKind.Query && text.length < minQueryLength)) {
    return { scored: [], notLoaded: 0 };
  }

  const isMatchedBySource = search.kind === AppCommandSearchKind.Query;
  const loaded = isMatchedBySource ? await search.find(text) : await search.load();
  const { hits, total } = Array.isArray(loaded) ? { hits: loaded, total: loaded.length } : loaded;

  const scored = hits.flatMap(({ key, title, description, keywords, parameters }) => {
    const match = matchCandidate(text, { key, title, description, keywords, group: id, isMatchedBySource });
    return match ? [{ hit: { commandId: id, title, description, parameters }, score: match.score }] : [];
  });

  return { scored, notLoaded: total - hits.length };
}

export function createAppSteering({ appCommands, view, allows }: AppSteeringOptions): AppSteering {
  const offered = () => appCommands.list().filter((command) => command.isAvailable && allows(command));

  const commandOf = (id: string): AppCommand => {
    const command = appCommands.list().find((candidate) => candidate.id === id);
    if (!command) {
      throw new AppCommandError(AppCommandErrorKind.Unknown, `There is no command ${id}.`);
    }
    if (!allows(command)) {
      throw new AppCommandError(AppCommandErrorKind.NotAllowed, `The command ${id} is only for the person.`);
    }
    return command;
  };

  return {
    view,
    list: () =>
      offered().map(({ id, title, parameters, search }) => ({
        id,
        title,
        parameters,
        isSearchable: search !== undefined,
      })),
    search: async (text, commandId) => {
      const query = text.trim();
      const commands = commandId === undefined ? offered() : [commandOf(commandId)];
      const results = await Promise.allSettled(commands.map((command) => findHits(command, query)));
      const found = results.flatMap((result) => (result.status === 'fulfilled' ? result.value : []));
      const scored = found.flatMap((one) => one.scored);
      const total = found.reduce((sum, { notLoaded }) => sum + notLoaded, scored.length);
      const hits = scored
        .sort((left, right) => right.score - left.score)
        .slice(0, maxSteeringHits)
        .map(({ hit }) => hit);

      return { hits, total, hasFailed: results.some(({ status }) => status === 'rejected') };
    },
    run: async (id, parameters) => {
      const command = commandOf(id);
      if (command.section !== AppCommandSection.Page && view().hasUnsavedInput) {
        throw new AppCommandError(
          AppCommandErrorKind.UnsavedInput,
          'The person has unsaved changes in an editor. They have to save or discard them first.',
        );
      }

      await appCommands.execute(id, parameters, AppCommandOrigin.Agent);
    },
  };
}
