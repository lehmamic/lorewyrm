import { useLingui } from '@lingui/react/macro';
import { Search } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';

import { CommandDialog, CommandFooter, CommandInput, CommandList, IconButton, Spinner } from '@dm-tool/design-system';

import { QueryBoundary } from '../relay/query-boundary';
import { CommandMessage } from './command-bar.styled';
import { CommandResults } from './command-results';
import { commandShortcutLabel, useCommandShortcut } from './use-command-shortcut';

export function CommandBar({ campaignId }: { campaignId: string | null }) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');

  const change = useCallback((open: boolean) => {
    setIsOpen(open);
    setInput('');
  }, []);
  useCommandShortcut(useCallback(() => change(!isOpen), [change, isOpen]));

  const select = (path: string) => {
    change(false);
    void navigate(path);
  };

  return (
    <>
      <IconButton
        label={t`Search and commands`}
        icon={<Search aria-hidden />}
        shortcut={commandShortcutLabel()}
        onClick={() => change(true)}
      />
      <CommandDialog
        open={isOpen}
        onOpenChange={change}
        title={t`Search and commands`}
        shouldFilter={false}
        footer={
          <CommandFooter
            hints={[
              { keys: ['\u2191', '\u2193'], label: t`Select` },
              { keys: ['\u21b5'], label: t`Open` },
              { keys: ['#'], label: t`Compendium` },
            ]}
          />
        }
      >
        <CommandInput value={input} onValueChange={setInput} placeholder={t`Go to, or # for the compendium`} />
        <CommandList label={t`Results`}>
          <QueryBoundary
            fallback={
              <CommandMessage>
                <Spinner label={t`Loading`} />
              </CommandMessage>
            }
            errorFallback={
              <CommandMessage>{t`The search could not be loaded. Close it and try again.`}</CommandMessage>
            }
          >
            <CommandResults campaignId={campaignId} input={input} onSelect={select} />
          </QueryBoundary>
        </CommandList>
      </CommandDialog>
    </>
  );
}
