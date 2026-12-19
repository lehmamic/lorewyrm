using System.Text.Json;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Compendium.Queries.DescribeEntryRolls;

public sealed record DescribeEntryRollsQuery(
    string EntryId,
    JsonElement? Character = null,
    CampaignId? CampaignId = null,
    int? SlotLevel = null,
    string Locale = "en",
    bool AllowOtherSystem = false,
    bool IncludeOwnBooks = false)
    : IQuery<IReadOnlyList<RollDescriptionResponse>>;
