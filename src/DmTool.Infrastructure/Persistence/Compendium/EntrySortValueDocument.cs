using DmTool.Application.Compendium;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record EntrySortValueDocument(string Path, double Value)
{
    public static List<EntrySortValueDocument>? ListOf(string? data, IReadOnlyList<string> paths) =>
        paths.Count == 0
            ? null
            : [.. EntrySortValues.Read(data, paths).Select(value => new EntrySortValueDocument(value.Key, value.Value))];
}
