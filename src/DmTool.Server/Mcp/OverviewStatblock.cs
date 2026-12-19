using DmTool.Application.Statblocks;

namespace DmTool.Server.Mcp;

public sealed record OverviewStatblock(Guid Id, string Name)
{
    internal static OverviewStatblock From(StatblockResponse statblock) =>
        new(statblock.Id, statblock.Name);
}
