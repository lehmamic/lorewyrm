using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

internal sealed record RemovedContent(
    IReadOnlyList<RemovedSubject> Entries, IReadOnlyList<RemovedSubject> Layers, IReadOnlyList<RemovedSubject> Packs)
{
    public static RemovedContent Of(
        IReadOnlyList<CompendiumEntry> entries, IReadOnlyList<ContentPack> packs, SourceAccess access, string locale)
    {
        var named = entries
            .Select(entry => (Entry: entry, Name: entry.Read(access).NameIn(locale)))
            .ToArray();

        return new RemovedContent(
            [
                .. named.Where(item => item.Entry.IsRemoved).Select(item => new RemovedSubject(
                    item.Entry.Id.Value,
                    PackId: null,
                    item.Name,
                    [.. item.Entry.Layers.Select(layer => layer.PackId.Value).Order(StringComparer.Ordinal)],
                    item.Entry.RemovedAt!.Value,
                    Single(item.Entry, item.Name))),
            ],
            [
                .. named.Where(item => !item.Entry.IsRemoved).SelectMany(item => item.Entry.Layers
                    .Where(layer => layer.IsRemoved)
                    .Select(layer => new RemovedSubject(
                        item.Entry.Id.Value,
                        layer.PackId.Value,
                        item.Name,
                        [layer.PackId.Value],
                        (layer.RemovedAt ?? layer.RetiredAt)!.Value,
                        Single(item.Entry, item.Name)))),
            ],
            [
                .. packs.Where(pack => pack.Retirement is { IsRetired: true }).Select(pack => new RemovedSubject(
                    EntryId: null,
                    pack.Id.Value,
                    NameOf(pack, locale),
                    [pack.Id.Value],
                    pack.Retirement!.RetiredAt,
                    named.Where(item => item.Entry.LayerOf(pack.Id) is not null)
                        .ToDictionary(item => item.Entry.Id.Value, item => item.Name, StringComparer.Ordinal))),
            ]);
    }

    private static Dictionary<string, string> Single(CompendiumEntry entry, string name) =>
        new(StringComparer.Ordinal) { [entry.Id.Value] = name };

    private static string NameOf(ContentPack pack, string locale) =>
        string.Join(", ", pack.Sources.Select(source => source.Name.Resolve(locale, pack.OriginalLanguage).Text)) is { Length: > 0 } names
            ? names
            : pack.Id.Value;
}
