import { Archive, CircleCheck, CircleDashed, Eye, type LucideIcon, PencilLine } from 'lucide-react';

import { StatusDot } from '@lorewyrm/design-system';

import { type ArticleStatus, statusTone } from './article-status';

export const articleStatusIcons: Record<ArticleStatus, LucideIcon> = {
  DRAFT: PencilLine,
  STUB: CircleDashed,
  READY: CircleCheck,
  PUBLISHED: Eye,
  OUTDATED: Archive,
};

export function ArticleStatusMark({ status, label }: { status: string; label?: string }) {
  const Icon = articleStatusIcons[status as ArticleStatus];

  return <StatusDot tone={statusTone(status)} label={label} icon={Icon && <Icon />} />;
}
