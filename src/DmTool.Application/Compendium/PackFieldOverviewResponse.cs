namespace DmTool.Application.Compendium;

public sealed record PackFieldOverviewResponse(
    string Field, IReadOnlyList<string> Overridden, IReadOnlyList<string> Omitted, IReadOnlyList<string> FromPlugin);
