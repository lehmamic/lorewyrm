using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Sessions.Queries.ListCampaignSessions;

public sealed record ListCampaignSessionsQuery(CampaignId CampaignId) : IQuery<IReadOnlyList<SessionResponse>>;
