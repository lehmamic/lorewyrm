import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { ArrowLeft, CornerDownLeft, Search } from 'lucide-react';
import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import {
  Badge,
  CommandDialog,
  CommandEmpty,
  CommandFooter,
  type CommandFooterHint,
  CommandGroup,
  CommandHighlight,
  CommandInput,
  CommandItem,
  CommandList,
  ControlSize,
  IconButton,
  Tone,
  VisuallyHidden,
} from '@lorewyrm/design-system';

import { type AppCommand, AppCommandSearchKind, type AppCommandValues, useAppCommands } from '../app-commands';
import { useErrorToast } from '../feedback/use-error-toast';
import { usePlatform } from '../platform/platform-context';
import { shortcutText } from '../platform/shortcut';
import { useSession } from '../session/session-context';
import { CommandActivation } from './command-activation';
import { CommandBarMode, CommandBarNotice } from './command-bar.styled';
import { type BarItem, type BarItemSources, pickItems, searchItems } from './command-bar-items';
import { CommandPrefix, parseCommandQuery } from './command-prefix';
import { readRecentCommands, rememberCommand } from './recent-commands';
import { useCommandBarLabels } from './use-command-bar-labels';
import { useCommandBarShortcut } from './use-command-bar-shortcut';
import { useListHits } from './use-list-hits';
import { minQueryLength, useQueryHits } from './use-query-hits';

type BarMode = { activation: CommandActivation; commandId: string };

type BarState = {
  isOpen: boolean;
  input: string;
  mode: BarMode | null;
  selected: string | null;
};

const closed: BarState = { isOpen: false, input: '', mode: null, selected: null };
const inputItemKey = 'input';

function inputPropertyOf(command: AppCommand) {
  const name = command.parameters.required[0];
  return { name, ...command.parameters.properties[name] };
}

export function CommandBar() {
  const { t } = useLingui();
  const { groupLabel } = useCommandBarLabels();
  const appCommands = useAppCommands();
  const registered = useSyncExternalStore(appCommands.subscribe, appCommands.list);
  const commands = useMemo(() => registered.filter(({ isAvailable }) => isAvailable), [registered]);
  const { storage } = usePlatform();
  const { user } = useSession();
  const userKey = user.email ?? user.displayName;
  const showError = useErrorToast();
  const [state, setState] = useState(closed);
  const [recents, setRecents] = useState(() => readRecentCommands(storage, userKey));
  const [isRunning, setIsRunning] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const { isOpen, input } = state;
  const modeCommand = commands.find(({ id }) => id === state.mode?.commandId) ?? null;
  const mode = modeCommand && state.mode;
  const isInputMode = mode?.activation === CommandActivation.Input;
  const query = mode ? { prefix: null, text: input.trim() } : parseCommandQuery(input);
  const searchesCompendium = mode === null && (query.prefix === null || query.prefix === CommandPrefix.Compendium);
  const searchesByQuery = searchesCompendium || modeCommand?.search?.kind === AppCommandSearchKind.Query;

  const lists = useListHits(commands, isOpen);
  const queries = useQueryHits(commands, query.text, isOpen && !isInputMode && searchesByQuery);
  const sources: BarItemSources = { commands, recents, lists, queries };
  const groups = isInputMode
    ? []
    : modeCommand
      ? pickItems(modeCommand, query.text, sources)
      : searchItems(query, sources);
  const items = groups.flatMap(({ hits }) => hits);
  const shownCount = items.length;
  const totalCount = groups.reduce((sum, { total }) => sum + total, 0);

  const inputProperty = isInputMode && modeCommand ? inputPropertyOf(modeCommand) : null;
  const canSubmit = inputProperty !== null && query.text.length >= Math.max(inputProperty.minLength ?? 1, 1);
  const itemKeys = inputProperty ? (canSubmit ? [inputItemKey] : []) : items.map(({ key }) => key);
  const selected = state.selected && itemKeys.includes(state.selected) ? state.selected : (itemKeys[0] ?? '');

  const close = () => setState((current) => ({ ...current, isOpen: false }));
  const changeInput = (next: string) => setState((current) => ({ ...current, input: next, selected: null }));
  const enterMode = (next: BarMode | null) => {
    setState({ ...closed, isOpen: true, mode: next });
    inputRef.current?.focus();
  };
  const leaveMode = () => enterMode(null);

  const toggle = useCallback(
    (withCommands: boolean) =>
      setState((current) =>
        current.isOpen && !withCommands
          ? { ...current, isOpen: false }
          : { ...closed, isOpen: true, input: withCommands ? CommandPrefix.Commands : '' },
      ),
    [],
  );
  useCommandBarShortcut(toggle);

  const activate = (item: BarItem) => {
    if (item.activation !== CommandActivation.Run) {
      enterMode({ activation: item.activation, commandId: item.command.id });
      return;
    }

    setRecents(
      rememberCommand(storage, userKey, {
        commandId: item.command.id,
        parameters: item.parameters,
        title: item.title,
      }),
    );
    close();
    appCommands.execute(item.command.id, item.parameters).catch(showError);
  };

  const submitInput = async (command: AppCommand, values: AppCommandValues) => {
    if (isRunning) {
      return;
    }

    setIsRunning(true);
    try {
      await appCommands.execute(command.id, values);
      close();
    } catch (error) {
      showError(error);
    } finally {
      setIsRunning(false);
    }
  };

  const isLoading = lists.isLoading || queries.isLoading;
  const needsMoreLetters =
    query.text.length < minQueryLength &&
    (query.prefix === CommandPrefix.Compendium || modeCommand?.search?.kind === AppCommandSearchKind.Query);
  const emptyText = inputProperty
    ? inputProperty.title
    : needsMoreLetters
      ? t`Type at least ${minQueryLength} letters to search.`
      : isLoading
        ? t`Searching…`
        : query.prefix === CommandPrefix.Sessions && !query.text
          ? t`There are no sessions yet.`
          : query.prefix || query.text || mode
            ? t`Nothing found. Try another name.`
            : t`Type a name to search, or > for commands.`;
  const status = isRunning
    ? t`Working…`
    : !isOpen || isInputMode || (!query.text && !query.prefix)
      ? ''
      : items.length > 0
        ? totalCount > shownCount
          ? t`${shownCount} of ${totalCount} results shown`
          : t`${plural(items.length, { one: '# result', other: '# results' })}`
        : emptyText;
  const headingOf = ({ group, hits, total }: (typeof groups)[number]) => {
    const label = groupLabel(group);
    const shown = hits.length;

    return total > shown ? t`${label} · ${shown} of ${total}` : label;
  };

  const prefixHints: CommandFooterHint[] = [
    { keys: [CommandPrefix.Commands], label: t`Commands` },
    { keys: [CommandPrefix.Compendium], label: t`Compendium` },
    { keys: [CommandPrefix.Content], label: t`World and campaign` },
    { keys: [CommandPrefix.Sessions], label: t`Sessions` },
  ];
  const keyHints: CommandFooterHint[] = [
    { keys: ['↑', '↓'], label: t`Navigate` },
    { keys: ['↵'], label: isInputMode ? t`Confirm` : t({ message: 'Open', context: 'action' }) },
    { keys: ['Esc'], label: mode ? t`Back` : t`Close` },
  ];
  const placeholder = inputProperty ? inputProperty.title : modeCommand ? t`Search…` : t`Search or type a command…`;

  return (
    <>
      <IconButton
        label={t`Search and commands`}
        icon={<Search aria-hidden />}
        shortcut={shortcutText('p')}
        aria-haspopup="dialog"
        onClick={() => toggle(false)}
      />
      <CommandDialog
        open={isOpen}
        onOpenChange={(open) => !open && close()}
        title={modeCommand ? modeCommand.title : t`Command bar`}
        shouldFilter={false}
        value={selected}
        onValueChange={(value) =>
          setState((current) => ({ ...current, selected: value === itemKeys[0] ? null : value }))
        }
        onEscapeKeyDown={(event) => {
          if (mode) {
            event.preventDefault();
            leaveMode();
          }
        }}
        footer={<CommandFooter hints={input || mode ? keyHints : prefixHints} />}
      >
        <CommandInput
          ref={inputRef}
          value={input}
          onValueChange={changeInput}
          placeholder={placeholder}
          readOnly={isRunning}
          aria-busy={isRunning || isLoading}
          onKeyDown={(event) => {
            if (event.key === 'Backspace' && mode && input === '' && !event.nativeEvent.isComposing) {
              event.preventDefault();
              leaveMode();
            }
          }}
          start={
            modeCommand && (
              <CommandBarMode>
                <IconButton
                  label={t`Back to the search`}
                  icon={<ArrowLeft aria-hidden />}
                  size={ControlSize.Small}
                  tooltip={false}
                  onClick={leaveMode}
                  onKeyDown={(event) => event.key === 'Enter' && event.stopPropagation()}
                />
                <Badge tone={Tone.Accent}>{modeCommand.title}</Badge>
              </CommandBarMode>
            )
          }
        />
        <CommandList label={t`Results`}>
          <CommandEmpty>{emptyText}</CommandEmpty>
          {modeCommand && inputProperty && canSubmit && (
            <CommandItem
              value={inputItemKey}
              icon={modeCommand.icon ?? <CornerDownLeft aria-hidden />}
              disabled={isRunning}
              onSelect={() => void submitInput(modeCommand, { [inputProperty.name]: query.text })}
            >
              {t`${modeCommand.title}: “${query.text}”`}
            </CommandItem>
          )}
          {groups.map((ranked) => (
            <CommandGroup key={ranked.group} heading={headingOf(ranked)}>
              {ranked.hits.map((item) => (
                <CommandItem
                  key={item.key}
                  value={item.key}
                  icon={item.icon}
                  description={item.description}
                  shortcut={item.command.shortcut}
                  onSelect={() => activate(item)}
                >
                  <CommandHighlight text={item.title} positions={item.positions} />
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
        {!isInputMode && (lists.hasFailed || queries.hasFailed) && (
          <CommandBarNotice>{t`Some results could not be loaded.`}</CommandBarNotice>
        )}
        <VisuallyHidden role="status">{status}</VisuallyHidden>
      </CommandDialog>
    </>
  );
}
