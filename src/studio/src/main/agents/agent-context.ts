import type { AgentViewContext } from '../../preload/agent-api';
import type { GraphQLRequest } from '../api-client';
import { objectOf, textOf } from './json-fields';

export type ExecuteGraphQL = (request: GraphQLRequest) => Promise<unknown>;

const query = 'query AgentCampaignName($id: ID!) { campaign(id: $id) { name } }';

export async function lookUpCampaignName(execute: ExecuteGraphQL, campaignId: string | null): Promise<string | null> {
  if (!campaignId) {
    return null;
  }
  try {
    const answer = objectOf(await execute({ query, variables: { id: campaignId } }));
    return textOf(objectOf(objectOf(answer.data).campaign).name) || null;
  } catch {
    return null;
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
