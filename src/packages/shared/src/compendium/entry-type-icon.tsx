import { FileText, type LucideIcon, Package, Scale, Skull, Sparkles, Sword } from 'lucide-react';

import type { EntryTypeDefinition } from '@lorewyrm/plugin-api';

import { PluginIcon } from '../rule-engine/plugin-icon';

const icons: Record<string, LucideIcon> = {
  spell: Sparkles,
  monster: Skull,
  'magic-item': Package,
  item: Package,
  weapon: Sword,
  armor: Package,
  rule: Scale,
};

export function EntryTypeIcon({ type, definition }: { type: string; definition: EntryTypeDefinition | null }) {
  if (definition?.icon) {
    return <PluginIcon icon={definition.icon} />;
  }
  const Icon = icons[type] ?? FileText;

  return <Icon aria-hidden />;
}
