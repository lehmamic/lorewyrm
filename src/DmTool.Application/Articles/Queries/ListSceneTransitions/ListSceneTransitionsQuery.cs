using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Articles.Queries.ListSceneTransitions;

public sealed record ListSceneTransitionsQuery(CampaignId CampaignId) : IQuery<IReadOnlyList<SceneLinkResponse>>;
