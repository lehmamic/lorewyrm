using DmTool.Domain.Statblocks;

namespace DmTool.Application.Statblocks;

internal sealed record ResolvedStatblock(
    Statblock Statblock, string Data, string? BaseData, string? BaseName, bool IsBaseAvailable);
