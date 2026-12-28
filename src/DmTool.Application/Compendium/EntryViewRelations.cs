using System.Collections.Concurrent;
using System.Text.Json;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Compendium;

internal sealed class EntryViewRelations
{
    private static readonly ConcurrentDictionary<string, EntryViewRelations> Parsed = new(StringComparer.Ordinal);

    private EntryViewRelations(IReadOnlyList<(string Type, EntryViewRelation Relation)> declared) => Declared = declared;

    public static EntryViewRelations None { get; } = new([]);

    public IReadOnlyList<(string Type, EntryViewRelation Relation)> Declared { get; }

    public static EntryViewRelations Of(RulePlugin? plugin) =>
        plugin is null ? None : Parsed.GetOrAdd(plugin.ContentHash, _ => Parse(plugin));

    public IEnumerable<EntryViewRelation> For(string type) =>
        Declared.Where(declared => declared.Type == type).Select(declared => declared.Relation);

    private static EntryViewRelations Parse(RulePlugin plugin)
    {
        using var document = JsonDocument.Parse(plugin.Pack);
        return ContentPackJson.Optional(document.RootElement, "entryViews") is { } views
            ? new EntryViewRelations(
            [
                .. views.EnumerateObject().SelectMany(view => Read(view.Value).Select(relation => (view.Name, relation))),
            ])
            : None;
    }

    private static EntryViewRelation[] Read(JsonElement view) =>
        ContentPackJson.Optional(view, "relations") is { } relations
            ?
            [
                .. relations.EnumerateArray().Select(relation => new EntryViewRelation(
                    ContentPackJson.String(relation, "facet"),
                    ContentPackJson.Optional(relation, "label") is { } label ? ContentPackJson.Text(label) : null,
                    ContentPackJson.Optional(relation, "reverse") is { } reverse
                        ? ContentPackJson.Text(reverse.GetProperty("label"))
                        : null)),
            ]
            : [];
}
