import { useMatches } from 'react-router';

export type ActiveContext = {
  campaignId: string | null;
  worldId: string | null;
};

export function useActiveContext(): ActiveContext {
  const params = useMatches().at(-1)?.params;

  return { campaignId: params?.campaignId ?? null, worldId: params?.worldId ?? null };
}
