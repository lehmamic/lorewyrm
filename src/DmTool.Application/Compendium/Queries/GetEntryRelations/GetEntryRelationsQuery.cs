using DmTool.Application.Abstractions.Compendium;
using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Compendium.Queries.GetEntryRelations;

public sealed record GetEntryRelationsQuery(
    IReadOnlyList<string> Ids,
    string Locale = "en",
    CampaignId? CampaignId = null,
    SourceScope Scope = SourceScope.Reader,
    string? PreferredSource = null)
    : IQuery<IReadOnlyList<EntryRelationsResponse>>
{
    public const int MaxIds = 200;
}
