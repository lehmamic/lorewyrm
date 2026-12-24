namespace DmTool.Application.Compendium;

internal sealed record ReplacementFindings(IReadOnlyList<string> Problems, IReadOnlyList<string> Warnings)
{
    public static ReplacementFindings None { get; } = new([], []);
}
