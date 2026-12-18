using DmTool.Domain.Campaigns;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Queries.ListFreeSessionDates;

public sealed record ListFreeSessionDatesQuery(CampaignId CampaignId, LocalDateTime After, int Count) : IQuery<IReadOnlyList<LocalDateTime>>;
