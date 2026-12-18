using System.Text.Json;
using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Compendium.Queries.CheckPrerequisites;

public sealed record CheckPrerequisitesQuery(IReadOnlyList<string> EntryIds, JsonElement Character, CampaignId? CampaignId = null)
    : IQuery<IReadOnlyList<PrerequisiteCheckResponse>>
{
    public const int MaxIds = 200;
}
