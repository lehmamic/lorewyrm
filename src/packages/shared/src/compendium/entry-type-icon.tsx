import { FileText, type LucideIcon, Package, Scale, Skull, Sparkles, Sword } from 'lucide-react';

const icons: Record<string, LucideIcon> = {
  spell: Sparkles,
  monster: Skull,
  'magic-item': Package,
  item: Package,
  weapon: Sword,
  armor: Package,
  rule: Scale,
};

export function EntryTypeIcon({ type }: { type: string }) {
  const Icon = icons[type] ?? FileText;

  return <Icon aria-hidden />;
}
