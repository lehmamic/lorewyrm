import { useLingui } from '@lingui/react/macro';
import { CalendarPlus, Play } from 'lucide-react';
import { useLayoutEffect, useMemo, useRef } from 'react';

import {
  ControlSize,
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  StatusDot,
} from '@lorewyrm/design-system';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import type { RunTarget } from '../articles/run-target';
import { useDateFormat } from '../i18n/format-date';
import { parseLocalDateTime } from '../relay/scalars';
import { sessionStatusTone } from '../sessions/session-status';
import { useSessionLabels } from '../sessions/use-session-labels';
import { RunButton, SessionChoice, SessionChoiceMeta, SessionChoiceTitle, SessionMenu } from './run-from-here.styled';
import { useRunFrom } from './use-run-from';

type RunFromHereProps = {
  campaignId: string;
  target: RunTarget;
  isPlot: boolean;
};

export function RunFromHere({ campaignId, target, isPlot }: RunFromHereProps) {
  const { t } = useLingui();
  const { formatDateTime } = useDateFormat();
  const { statusLabel } = useSessionLabels();
  const { start, choices, isChoosing, stopChoosing, runIn, runInNew, isProcessing } = useRunFrom(campaignId, target);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { name } = target.scene;
  const label = isPlot ? t`Run from here: ${name}` : t`Run from here`;

  // The command also runs while the button, and with it the menu, is scrolled out of view
  useLayoutEffect(() => {
    if (isChoosing) {
      buttonRef.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [isChoosing]);

  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: 'session.runFromHere',
        title: label,
        section: AppCommandSection.Page,
        effect: AppCommandEffect.Change,
        icon: <Play aria-hidden />,
        parameters: noParameters,
        isAvailable: true,
        run: start,
      },
    ],
    [label, start],
  );
  useRegisterAppCommands(commands);

  return (
    <DropdownMenu open={isChoosing} onOpenChange={(isOpen) => (isOpen ? void start() : stopChoosing())}>
      <DropdownMenuTrigger
        asChild
        // Only a click may write: not a touch that starts to scroll, and not an arrow key
        onPointerDown={(event) => event.preventDefault()}
        onKeyDown={(event) => event.key === 'ArrowDown' && event.preventDefault()}
      >
        <RunButton
          ref={buttonRef}
          size={ControlSize.Small}
          fullWidth
          iconStart={<Play aria-hidden />}
          isLoading={isProcessing}
          onClick={() => void start()}
        >
          {label}
        </RunButton>
      </DropdownMenuTrigger>
      <SessionMenu>
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t`Which session?`}</DropdownMenuLabel>
          {choices.map(({ id, title, status, date }) => (
            <DropdownMenuItem
              key={id}
              icon={<StatusDot tone={sessionStatusTone(status)} />}
              onSelect={() => void runIn(id)}
            >
              <SessionChoice>
                <SessionChoiceTitle>{title}</SessionChoiceTitle>
                <SessionChoiceMeta>
                  {` · ${date ? formatDateTime(parseLocalDateTime(date)) : statusLabel(status)}`}
                </SessionChoiceMeta>
              </SessionChoice>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem icon={<CalendarPlus aria-hidden />} onSelect={() => void runInNew()}>
          {t`New session`}
        </DropdownMenuItem>
      </SessionMenu>
    </DropdownMenu>
  );
}
