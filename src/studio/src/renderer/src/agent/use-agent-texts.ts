import { useLingui } from '@lingui/react/macro';

import { Tone } from '@lorewyrm/design-system';
import { type CurrentView, ViewKind } from '@lorewyrm/shared';

import {
  type AgentAccess,
  AgentFailure,
  type AgentFileAccess,
  AgentJobKind,
  AgentState,
} from '../../../preload/agent-api';

export function useStateText(): (state: AgentState) => { text: string; tone: Tone } {
  const { t } = useLingui();
  const texts: Record<AgentState, { text: string; tone: Tone }> = {
    checking: { text: t`Checking`, tone: Tone.Neutral },
    missing: { text: t`Not installed`, tone: Tone.Neutral },
    'too-old': { text: t`Update needed`, tone: Tone.Warning },
    'logged-out': { text: t`Not logged in`, tone: Tone.Warning },
    ready: { text: t`Ready`, tone: Tone.Success },
  };
  return (state) => texts[state];
}

export function useAccessText(): (access: AgentAccess) => string {
  const { t } = useLingui();
  const withoutWeb: Record<AgentFileAccess, string> = {
    off: t`No web, no files`,
    read: t`No web, reads files`,
    write: t`No web, reads and writes files`,
  };
  const withWeb: Record<AgentFileAccess, string> = {
    off: t`Web, no files`,
    read: t`Web, reads files`,
    write: t`Web, reads and writes files`,
  };
  return ({ files, hasWeb }) => (hasWeb ? withWeb : withoutWeb)[files];
}

export function useFailureText(): (failure: AgentFailure) => string {
  const { t } = useLingui();
  const texts: Record<AgentFailure, string> = {
    'no-agent': t`No agent is ready. Install one or log in under Settings > Agent.`,
    'not-found': t`The agent is missing or too old. Look at it under Settings > Agent.`,
    'logged-out': t`The agent is not logged in. Log in under Settings > Agent.`,
    'needs-mac-os': t`On this system only Claude can work without access to your files. Set up Claude, or give the agent access to files under Settings > Agent.`,
    busy: t`The agent is still busy with something else.`,
    timeout: t`The agent took too long and was stopped.`,
    cancelled: t`Stopped.`,
    'used-up': t`The quota of your account is used up. Try again later or switch to another agent.`,
    'no-image': t`The agent delivered no picture. A free account or a model without pictures can be the reason.`,
    failed: t`The agent stopped with an error.`,
  };
  return (failure) => texts[failure];
}

export function useJobText(): (kind: AgentJobKind) => string {
  const { t } = useLingui();
  const texts: Record<AgentJobKind, string> = {
    'session-log': t`Draft session log`,
    summary: t`Summarise`,
    'style-check': t`Check style`,
  };
  return (kind) => texts[kind];
}

export function useViewText(): (view: CurrentView) => string {
  const { t } = useLingui();
  const texts: Record<ViewKind, string> = {
    app: t`No campaign or world open`,
    campaign: t`Campaign`,
    world: t`World`,
    session: t`Session`,
    article: t`Article`,
    encounter: t`Encounter`,
    character: t`Character`,
    statblock: t`Stat block`,
    'compendium-entry': t`Compendium entry`,
    book: t`Book`,
  };
  return ({ kind, title }) => (title ? `${texts[kind]}: ${title}` : texts[kind]);
}

const jobsOfView: Partial<Record<ViewKind, readonly AgentJobKind[]>> = {
  [ViewKind.Session]: [AgentJobKind.SessionLog, AgentJobKind.Summary],
  [ViewKind.Article]: [AgentJobKind.Summary, AgentJobKind.StyleCheck],
  [ViewKind.Campaign]: [AgentJobKind.Summary],
};

export const jobsFor = ({ kind }: CurrentView): readonly AgentJobKind[] => jobsOfView[kind] ?? [];
