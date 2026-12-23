using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Compendium.Queries.GetEntryViews;

public sealed record GetEntryViewsQuery(string SystemId, CampaignId? CampaignId = null) : IQuery<IReadOnlyList<EntryViewResponse>>;
