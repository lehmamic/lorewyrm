import { LinkKind } from '../links/link-kind';
import {
  campaignEncountersPath,
  campaignPath,
  campaignSessionsPath,
  characterPath,
  entryTargetPath,
  sessionLogPath,
  worldPath,
} from '../routing/app-path';

export type ReferencingObject = {
  readonly kind: string;
  readonly targetId: string;
  readonly category: string | null | undefined;
  readonly campaignId: string | null | undefined;
  readonly worldId: string | null | undefined;
  readonly sessionId: string | null | undefined;
};

export function referencePath({
  kind,
  targetId,
  category,
  campaignId = null,
  worldId = null,
  sessionId,
}: ReferencingObject): string | null {
  const location = { campaignId, worldId };
  const target = { id: targetId, category: category ?? null, isCampaignArticle: campaignId !== null };

  switch (kind) {
    case 'CHARACTER':
      return characterPath(campaignId, targetId);
    case 'STATBLOCK':
      return entryTargetPath({ ...target, kind: LinkKind.Statblock }, location);
    case 'ARTICLE':
      return entryTargetPath({ ...target, kind: LinkKind.Article }, location);
    case 'ENCOUNTER':
      return campaignId && campaignEncountersPath(campaignId, targetId);
    case 'SESSION':
      return campaignId && campaignSessionsPath(campaignId, targetId);
    case 'SESSION_LOG':
      return campaignId && sessionId ? sessionLogPath(campaignId, sessionId, targetId) : null;
    case 'CAMPAIGN':
      return campaignPath(targetId);
    case 'WORLD':
      return worldPath(targetId);
    default:
      return null;
  }
}
