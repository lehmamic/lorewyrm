namespace DmTool.Domain.Compendium;

public sealed record EntryCompletion(ContentPackId PackId, EntrySource Source, IReadOnlyList<string> Parts)
{
    internal bool HasImage { get; init; }

    internal IReadOnlyList<string> Overridden { get; init; } = [];

    internal IReadOnlyList<string> Omitted { get; init; } = [];

    public IReadOnlyCollection<string> Languages { get; internal init; } = [];

    internal EntryCompletion? Shown(bool withImage)
    {
        IReadOnlyList<string> shown = withImage ? [.. Parts, EntryPart.Image] : Parts;
        return shown.Count == 0 ? null : this with { Parts = shown };
    }
}
