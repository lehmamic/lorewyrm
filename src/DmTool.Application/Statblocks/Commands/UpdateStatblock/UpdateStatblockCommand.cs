using DmTool.Domain.RulePlugins;
using DmTool.Domain.Statblocks;
using Mediator;

namespace DmTool.Application.Statblocks.Commands.UpdateStatblock;

public sealed record UpdateStatblockCommand(
    StatblockId StatblockId,
    string Name,
    string Data,
    string? Notes,
    string? BaseEntryId,
    StatblockId? BaseStatblockId,
    PluginCompatibility? Client = null) : ICommand<StatblockResponse>;
