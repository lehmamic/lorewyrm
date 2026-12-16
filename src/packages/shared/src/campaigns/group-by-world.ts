type WithWorld = { readonly world: { readonly worldId: string } };

export type WorldGroup<T extends WithWorld> = {
  world: T['world'];
  campaigns: T[];
};

export function groupByWorld<T extends WithWorld>(campaigns: ReadonlyArray<T>): WorldGroup<T>[] {
  const groups = new Map<string, WorldGroup<T>>();

  for (const campaign of campaigns) {
    const group = groups.get(campaign.world.worldId);

    if (group) {
      group.campaigns.push(campaign);
    } else {
      groups.set(campaign.world.worldId, { world: campaign.world, campaigns: [campaign] });
    }
  }

  return [...groups.values()];
}
