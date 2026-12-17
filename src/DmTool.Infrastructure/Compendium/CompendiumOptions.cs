namespace DmTool.Infrastructure.Compendium;

internal sealed class CompendiumOptions
{
    public const string Section = "Compendium";

    public string? PackPath { get; init; }

    public IReadOnlyList<string> UnlockedSources { get; init; } = [];
}
