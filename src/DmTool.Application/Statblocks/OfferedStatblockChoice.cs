namespace DmTool.Application.Statblocks;

internal sealed record OfferedStatblockChoice(string Id, int Count, IReadOnlyList<string> Options);
