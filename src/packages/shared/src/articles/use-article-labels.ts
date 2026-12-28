import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';

import type { ArticleCategory, ArticleCategoryGroup } from './article-category';
import type { ArticleStatus } from './article-status';
import type { ArticleReferenceField } from './reference-fields';

export function useArticleLabels() {
  const { t } = useLingui();

  return useMemo(() => {
    const categories: Record<ArticleCategory, string> = {
      GENERAL: t`General`,
      GEOGRAPHY: t`Geography`,
      SETTLEMENT: t`Settlement`,
      BUILDING: t`Building`,
      COUNTRY: t`Country`,
      PERSON: t`Person`,
      ORGANISATION: t`Organisation`,
      SPECIES: t`Species`,
      CULTURE: t`Culture`,
      RELIGION: t`Religion`,
      DEITY: t`Deity`,
      MYTH: t`Myth`,
      TRADITION: t`Tradition`,
      LANGUAGE: t`Language`,
      TITLE: t`Title`,
      PROFESSION: t`Profession`,
      MILITARY: t`Military`,
      FORMATION: t`Formation`,
      CONFLICT: t`Conflict`,
      ITEM: t`Item`,
      MATERIAL: t`Material`,
      VEHICLE: t`Vehicle`,
      TECHNOLOGY: t`Technology`,
      SPELL: t`Spell`,
      NATURAL_LAW: t`Natural law`,
      CONDITION: t`Condition`,
      DOCUMENT: t`Document`,
      PROSE: t`Prose`,
      PLOT: t`Plot`,
      SESSION_REPORT: t`Session report`,
      SCENE: t`Scene`,
    };
    const groups: Record<ArticleCategoryGroup, string> = {
      story: t`Story`,
      places: t`Places`,
      people: t`People and groups`,
      beliefs: t`Beliefs and lore`,
      things: t`Things and rules`,
      general: t`Other`,
    };
    const statuses: Record<ArticleStatus, { label: string; description: string }> = {
      DRAFT: { label: t`Draft`, description: t`Work in progress, may still change.` },
      STUB: { label: t`Stub`, description: t`Only a placeholder, the content is still missing.` },
      READY: { label: t`Ready`, description: t`Fully prepared, not visible to players.` },
      PUBLISHED: { label: t`Published`, description: t`Visible to players.` },
      OUTDATED: { label: t`Outdated`, description: t`No longer true, kept for reference.` },
    };
    const fields: Record<ArticleReferenceField, string> = {
      faction: t`Faction`,
      location: t`Location`,
      locatedIn: t`Located in`,
      seat: t`Seat`,
      religion: t`Religion`,
      owner: t`Owner`,
    };

    return {
      categoryLabel: (category: string) => categories[category as ArticleCategory] ?? category,
      groupLabel: (group: ArticleCategoryGroup) => groups[group],
      statusLabel: (status: string) => statuses[status as ArticleStatus]?.label ?? t`Unknown status`,
      statusDescription: (status: string) => statuses[status as ArticleStatus]?.description ?? '',
      fieldLabel: (field: string) => fields[field as ArticleReferenceField] ?? field,
    };
  }, [t]);
}
