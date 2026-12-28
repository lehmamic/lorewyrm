using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Sessions.Queries.ListStoryCharacters;

public sealed record ListStoryCharactersQuery(CampaignId CampaignId, bool AsPlayers)
    : IQuery<IReadOnlyList<SessionReferenceResponse>>;
