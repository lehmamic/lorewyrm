using DmTool.Domain.Campaigns;

namespace DmTool.Server.GraphQL.Compendium;

public sealed record EntryViewsKey(string SystemId, CampaignId? CampaignId);
