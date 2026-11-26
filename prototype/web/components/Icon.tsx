import {
  Atom, Award, BookOpen, Building2, Castle, Church, Circle, Clapperboard, Cog, Crosshair, Feather, FileText, Flag, Flame, Gem, Globe, Hammer, HandHeart,
  HeartPulse, Languages, Layers, Milestone, MoonStar, Mountain, Network, NotebookPen, PawPrint, Scroll, Shield, Ship, Skull, Sparkles, Swords, User, UserRound,
  Users, WandSparkles, type LucideIcon,
} from 'lucide-react';

export const KIND_ICONS: Record<string, LucideIcon> = {
  spell: Sparkles, monster: Skull, item: Gem, rule: BookOpen, world: Globe, doc: FileText, npc: User, encounter: Swords, statblock: Shield,
};

/** icon per article category, the same Lucide icons as world-builder (`use-article-categories.ts`); scene and log are campaign-only */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  general: FileText, geography: Mountain, settlement: Castle, building: Building2, country: Flag, person: UserRound, organisation: Network,
  species: PawPrint, culture: Users, religion: Church, deity: Flame, myth: MoonStar, tradition: HandHeart, language: Languages, title: Award,
  profession: Hammer, military: Swords, formation: Shield, conflict: Crosshair, item: Gem, material: Layers, vehicle: Ship, technology: Cog,
  spell: WandSparkles, 'natural-law': Atom, condition: HeartPulse, document: Scroll, prose: BookOpen, plot: Milestone, 'session-report': Feather,
  scene: Clapperboard, log: NotebookPen,
};
/** review #76: articles show the icon of their category, the same as in the category picker of the editor */
export function docIcon(category?: string): LucideIcon {
  return CATEGORY_ICONS[category ?? ''] ?? FileText;
}

/** small tinted square with the icon of an entity kind; documents with a category get the category's icon */
export function KindIcon({ kind, size = 14, category }: { kind?: string; size?: number; category?: string }) {
  const I = (kind === 'doc' || kind === 'world') && category ? docIcon(category) : (kind && KIND_ICONS[kind]) || Circle;
  return <span className={'kind k-' + kind} aria-hidden="true"><I size={size} strokeWidth={2} /></span>;
}
