import '@xterm/xterm/css/xterm.css';

import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import { useEffect, useEffectEvent, useRef } from 'react';

import { useTheme } from '@lorewyrm/design-system';
import { keepsEscape, takesFocus } from '@lorewyrm/shared';

import type { AgentSession } from '../../../preload/agent-api';
import { useAgentState, useAgentStore } from './agent-store-context';
import { createOutputWriter } from './create-output-writer';
import { terminalTheme, tokenValue } from './terminal-theme';
import { TerminalRoot } from './terminal-view.styled';

const leaveKey = 'F6';
const isMac = navigator.userAgent.includes('Mac');

export type TerminalViewProps = {
  session: AgentSession;
  label: string;
  onLeave: () => void;
};

function isForBrowser(event: KeyboardEvent, hasSelection: boolean): boolean {
  return !isMac && event.ctrlKey && !event.altKey && (event.key === 'v' || (event.key === 'c' && hasSelection));
}

export function TerminalView({ session: { id, run, isRunning }, label, onLeave }: TerminalViewProps) {
  const store = useAgentStore();
  const { focusRequests } = useAgentState();
  const { resolvedTheme } = useTheme();
  const container = useRef<HTMLDivElement>(null);
  const terminal = useRef<Terminal | null>(null);
  // Activity runs the effects again each time the panel is shown, which is no request for the focus
  const answeredRequest = useRef<number | null>(null);
  const leave = useEffectEvent(onLeave);

  useEffect(() => {
    const element = container.current;
    if (!element) {
      return;
    }
    const xterm = new Terminal({
      fontFamily: tokenValue('--font-mono') || 'monospace',
      fontSize: Number.parseInt(tokenValue('--font-size-sm'), 10) || 13,
      theme: terminalTheme(),
      scrollback: 5_000,
      linkHandler: {
        activate: (_event, url) => {
          if (/^https?:\/\//.test(url)) {
            window.open(url);
          }
        },
      },
    });
    const fit = new FitAddon();
    xterm.loadAddon(fit);
    xterm.open(element);
    xterm.textarea?.setAttribute('aria-label', label);
    xterm.attachCustomKeyEventHandler((event) => {
      if (event.key === leaveKey) {
        if (event.type === 'keydown') {
          leave();
        }
        return false;
      }
      return !isForBrowser(event, xterm.hasSelection());
    });
    terminal.current = xterm;

    const listening = new AbortController();
    element.addEventListener(
      'keydown',
      (event) => {
        if (!isForBrowser(event, xterm.hasSelection())) {
          store.steering.inputInTerminal(id, event);
        }
      },
      { capture: true, signal: listening.signal },
    );

    const ignore = () => undefined;
    let isRepeating = false;
    const subscriptions = [
      xterm.onData((data) => {
        // xterm answers the queries in repeated output again, but the program already has those answers
        if (!isRepeating) {
          void store.api.sessions.write(id, data).catch(ignore);
        }
      }),
      xterm.onResize(({ cols, rows }) => void store.api.sessions.resize(id, { columns: cols, rows }).catch(ignore)),
    ];
    const writer = createOutputWriter(store.shownEnd({ id, run }), ({ data, end, isRepeated }) => {
      isRepeating ||= isRepeated;
      xterm.write(data, () => {
        if (terminal.current === xterm) {
          isRepeating = false;
          store.markShown({ id, run }, end);
        }
      });
    });
    const unsubscribe = store.onOutput(id, writer.add);
    void store.api.sessions.output(id).then(writer.restore, ignore);

    const observer = new ResizeObserver(() => fit.fit());
    observer.observe(element);
    fit.fit();
    void store.api.sessions.resize(id, { columns: xterm.cols, rows: xterm.rows }).catch(ignore);

    return () => {
      listening.abort();
      observer.disconnect();
      unsubscribe();
      subscriptions.forEach((subscription) => subscription.dispose());
      xterm.dispose();
      terminal.current = null;
    };
  }, [id, run, label, store]);

  useEffect(() => {
    if (terminal.current) {
      terminal.current.options.theme = terminalTheme();
    }
  }, [resolvedTheme]);

  useEffect(() => {
    Object.keys(takesFocus).forEach((name) => terminal.current?.textarea?.toggleAttribute(name, isRunning));
  }, [id, run, label, isRunning]);

  useEffect(() => {
    const request = isRunning ? focusRequests : null;
    if (request !== null && request !== answeredRequest.current) {
      terminal.current?.focus();
    }
    answeredRequest.current = request;
  }, [isRunning, focusRequests]);

  return <TerminalRoot ref={container} {...keepsEscape} />;
}
