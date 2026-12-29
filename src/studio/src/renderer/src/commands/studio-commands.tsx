import { useLingui } from '@lingui/react/macro';
import { Bot, FileText } from 'lucide-react';
import { useEffect, useMemo } from 'react';

import {
  type AppCommand,
  AppCommandEffect,
  AppCommandSection,
  noParameters,
  useCurrentView,
  useLocale,
  useRegisterAppCommands,
  useSideTools,
} from '@lorewyrm/shared';

import { agentJobKinds } from '../../../preload/agent-api';
import { agentToolId } from '../agent/agent-side-tool';
import { useAgentStore } from '../agent/agent-store-context';
import { jobsFor, useJobText } from '../agent/use-agent-texts';

export function StudioCommands() {
  const { t } = useLingui();
  const { locale } = useLocale();
  const store = useAgentStore();
  const view = useCurrentView();
  const { openTool } = useSideTools();
  const jobText = useJobText();
  const jobTitles = agentJobKinds.map(jobText).join('\n');

  useEffect(() => store.connect(), [store]);

  const commands = useMemo((): AppCommand[] => {
    const titles = jobTitles.split('\n');
    const withAgentShown = (act: () => Promise<void>) => {
      openTool(agentToolId);
      void act();
    };
    return [
      {
        id: 'agent.ask',
        title: t`Ask agent`,
        section: AppCommandSection.Agent,
        effect: AppCommandEffect.Show,
        icon: <Bot aria-hidden />,
        parameters: {
          type: 'object',
          properties: { prompt: { type: 'string', title: t`Question or task for the agent`, minLength: 1 } },
          required: ['prompt'],
        },
        isAvailable: true,
        run: ({ prompt }) => withAgentShown(() => store.ask(prompt ?? '', view, locale)),
      },
      {
        id: 'agent.open',
        title: t`Open agent`,
        section: AppCommandSection.Agent,
        effect: AppCommandEffect.Show,
        icon: <Bot aria-hidden />,
        parameters: noParameters,
        isAvailable: true,
        run: () => openTool(agentToolId),
      },
      ...agentJobKinds.map((kind, position): AppCommand => ({
        id: `agent.${kind}`,
        title: titles[position] ?? kind,
        section: AppCommandSection.Agent,
        effect: AppCommandEffect.Show,
        icon: <FileText aria-hidden />,
        parameters: noParameters,
        isAvailable: jobsFor(view).includes(kind),
        run: () => withAgentShown(() => store.runJob(kind, view, locale)),
      })),
    ];
  }, [jobTitles, locale, openTool, store, t, view]);
  useRegisterAppCommands(commands);

  return null;
}
