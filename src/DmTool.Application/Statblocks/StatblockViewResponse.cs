namespace DmTool.Application.Statblocks;

public sealed record StatblockViewResponse(
    StatblockResponse Statblock,
    string Data,
    string? BaseData,
    string? BaseName,
    bool IsBaseAvailable,
    string? Summary);
