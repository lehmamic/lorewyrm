using DmTool.Domain.Campaigns;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.Statblocks;
using Mediator;

namespace DmTool.Application.Statblocks.Commands.CreateStatblock;

public sealed record CreateStatblockCommand(
    CampaignId CampaignId,
    string Name,
    string? Data,
    string? Notes = null,
    string? BaseEntryId = null,
    StatblockId? BaseStatblockId = null,
    string? SourceKey = null,
    PluginCompatibility? Client = null,
    string? CopiedFromEntryId = null) : ICommand<StatblockResponse>;
