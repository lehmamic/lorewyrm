using DmTool.Application.Links;

namespace DmTool.Server.Mcp;

internal sealed record ContentSearchPage(IReadOnlyList<LinkTargetResponse> Targets, int Offset, int TotalCount)
{
    public string? Rest =>
        Offset + Targets.Count is var end && Targets.Count > 0 && end < TotalCount
            ? $"These are {Offset + 1} to {end} of {TotalCount} matches. Pass offset {end} for the next ones, or search for a longer name."
            : null;
}
