using DmTool.Domain.Campaigns;
using DmTool.Domain.Statblocks;
using Mediator;

namespace DmTool.Application.Statblocks.Queries.GetStatblockTemplate;

public sealed record GetStatblockTemplateQuery(
    CampaignId CampaignId, string? EntryId, StatblockId? StatblockId, string Locale) : IQuery<StatblockTemplateResponse>;
