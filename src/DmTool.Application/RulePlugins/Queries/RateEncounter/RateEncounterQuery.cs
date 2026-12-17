using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.RulePlugins.Queries.RateEncounter;

public sealed record RateEncounterQuery(
    CampaignId CampaignId,
    IReadOnlyList<int> PartyLevels,
    IReadOnlyList<EncounterOpponent> Opponents,
    string Locale = "en")
    : IQuery<EncounterDifficultyResponse>
{
    public const int MaxPartySize = 50;
    public const int MaxOpponents = 100;
    public const int MaxQuantity = 1000;
}
