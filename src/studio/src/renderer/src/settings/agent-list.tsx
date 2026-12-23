import { useLingui } from '@lingui/react/macro';
import { ChevronDown, ChevronUp } from 'lucide-react';

import {
  Badge,
  ControlSize,
  IconButton,
  StatusDot,
  Switch,
  Text,
  TextColor,
  TextSize,
  Tone,
} from '@lorewyrm/design-system';

import type { AgentId, AgentSettings, AgentsView } from '../../../preload/agent-api';
import { useAccessText, useStateText } from '../agent/use-agent-texts';
import { AgentItem, AgentItems, AgentName, AgentSelect } from './agent-settings.styled';

export type AgentListProps = {
  view: AgentsView;
  selectedId: AgentId;
  detailsId: string;
  onSelect: (id: AgentId) => void;
  onSave: (settings: AgentSettings[]) => void;
};

export function moved<T>(items: readonly T[], from: number, to: number): T[] {
  const item = items[from];
  const others = items.filter((_, position) => position !== from);
  return item === undefined ? [...items] : [...others.slice(0, to), item, ...others.slice(to)];
}

export function AgentList({ view: { agents, defaultId }, selectedId, detailsId, onSelect, onSave }: AgentListProps) {
  const { t } = useLingui();
  const stateText = useStateText();
  const accessText = useAccessText();
  const settings = agents.map((agent) => agent.settings);

  return (
    <AgentItems aria-label={t`Agents in the order they are used`}>
      {agents.map(({ id, label, program, version, state, settings: saved }, position) => {
        const { text, tone } = stateText(state);
        const installed = [program === label ? null : program, version].filter(Boolean).join(' ');
        return (
          <AgentItem key={id} data-selected={id === selectedId ? '' : undefined}>
            <AgentSelect
              type="button"
              aria-current={id === selectedId}
              aria-controls={detailsId}
              onClick={() => onSelect(id)}
            >
              <StatusDot tone={tone} />
              <AgentName>{label}</AgentName>
              <Text size={TextSize.ExtraSmall} color={TextColor.Muted}>
                {installed}
              </Text>
              <Text size={TextSize.ExtraSmall} color={TextColor.Muted}>
                {text}
              </Text>
              <Text size={TextSize.ExtraSmall} color={TextColor.Muted}>
                {accessText(saved)}
              </Text>
              {id === defaultId && <Badge tone={Tone.Accent}>{t`In use`}</Badge>}
            </AgentSelect>
            <IconButton
              label={t`Move ${label} up`}
              icon={<ChevronUp aria-hidden />}
              size={ControlSize.Small}
              disabled={position === 0}
              onClick={() => onSave(moved(settings, position, position - 1))}
            />
            <IconButton
              label={t`Move ${label} down`}
              icon={<ChevronDown aria-hidden />}
              size={ControlSize.Small}
              disabled={position === agents.length - 1}
              onClick={() => onSave(moved(settings, position, position + 1))}
            />
            <Switch
              aria-label={t`Use ${label}`}
              checked={saved.isEnabled}
              onCheckedChange={(checked) =>
                onSave(settings.map((other) => (other.id === id ? { ...other, isEnabled: checked } : other)))
              }
            />
          </AgentItem>
        );
      })}
    </AgentItems>
  );
}
