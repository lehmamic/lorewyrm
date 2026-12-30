namespace DmTool.Application.Compendium;

internal sealed record PackFindings(IReadOnlyList<string> Problems, IReadOnlyList<string> Warnings)
{
    public static PackFindings None { get; } = new([], []);

    public PackFindings And(PackFindings other) =>
        new([.. Problems, .. other.Problems], [.. Warnings, .. other.Warnings]);
}
