using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Queries.ListCampaignStory;

public sealed record ListCampaignStoryQuery(
    CampaignId CampaignId,
    bool OldestFirst,
    SessionLogKind? Kind,
    CharacterId? CharacterId,
    bool AsPlayers,
    int Offset,
    int Limit)
    : IQuery<StoryPageResponse>
{
    public const int DefaultLimit = 10;
    public const int MaxLimit = 50;
}
