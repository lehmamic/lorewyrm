import { AgentAccess, type AgentViewContext } from '../../preload/agent-api';
import type { GraphQLRequest } from '../api-client';
import { objectOf, textOf } from './json-fields';

export type CampaignRole = { access: AgentAccess; campaignName: string | null };

export type ExecuteGraphQL = (request: GraphQLRequest) => Promise<unknown>;

const query = 'query AgentCampaignRole($id: ID!) { campaign(id: $id) { name viewerRole } }';

export async function lookUpRole(execute: ExecuteGraphQL, campaignId: string | null): Promise<CampaignRole> {
  const unknown = { access: AgentAccess.ToolsOnly, campaignName: null };
  if (!campaignId) {
    return unknown;
  }
  try {
    const answer = objectOf(await execute({ query, variables: { id: campaignId } }));
    const campaign = objectOf(objectOf(answer.data).campaign);
    return {
      access: campaign.viewerRole === 'GAME_MASTER' ? AgentAccess.Files : AgentAccess.ToolsOnly,
      campaignName: textOf(campaign.name) || null,
    };
  } catch {
    return unknown;
  }
}

const maximumIdLength = 300;
const maximumTitleLength = 200;

const isOptionalText = (value: unknown, maximum: number): value is string | null =>
  value === null || (typeof value === 'string' && value.length > 0 && value.length <= maximum);

export function isViewContext(value: unknown): value is AgentViewContext {
  const context = value as AgentViewContext | null;
  return (
    typeof context?.kind === 'string' &&
    /^[a-z-]{1,40}$/.test(context.kind) &&
    [context.campaignId, context.worldId, context.entityId].every((id) => isOptionalText(id, maximumIdLength)) &&
    isOptionalText(context.title, maximumTitleLength)
  );
}
