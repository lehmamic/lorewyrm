using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Compendium.Queries.GetCompendiumEntries;

public sealed record GetCompendiumEntriesQuery(IReadOnlyList<string> Ids, string Locale = "en", CampaignId? CampaignId = null)
    : IQuery<IReadOnlyList<CompendiumEntryResponse>>
{
    public const int MaxIds = 200;
}
