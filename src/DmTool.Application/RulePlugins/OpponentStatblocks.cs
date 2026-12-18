using DmTool.Domain.Statblocks;

namespace DmTool.Application.RulePlugins;

internal sealed record OpponentStatblocks(
    IReadOnlyDictionary<StatblockId, string> Data,
    IReadOnlyList<StatblockId> Unknown,
    IReadOnlyList<Statblock> WithoutBase);
