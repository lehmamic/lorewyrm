using DmTool.Application.Compendium;
using DmTool.Domain.Compendium;
using MongoDB.Bson;

namespace DmTool.Infrastructure.Persistence.Compendium;

// What a comparison needs of the layers, so that the texts of the entries stay in the database.
internal static class LayerProjection
{
    private const string Layer = "$$layer";

    public static BsonDocument Versions { get; } = Of(new BsonDocument(
        Fields("packId", "origin", "firstImportedAt", "contentHash", "facetValues", "removedAt", "retiredAt"))
    {
        ["books"] = new BsonDocument("$setUnion", new BsonArray { BooksIn("sources"), BooksIn("variants") }),
    });

    public static BsonDocument FacetData { get; } = Of(new BsonDocument(Fields("packId", "facetValues", "data")));

    public static BsonDocument Links { get; } =
        Of(new BsonDocument(Fields("packId", "removedAt", "retiredAt", "replaces", "rollTable")));

    public static BsonDocument Outlines(BsonDocument? condition = null) => Of(
        new BsonDocument("$mergeObjects", new BsonArray
        {
            Layer,
            new BsonDocument
            {
                ["description"] = LanguagesOf($"{Layer}.description"),
                ["summary"] = LanguagesOf($"{Layer}.summary"),
                ["variants"] = Map($"{Layer}.variants", "variant", new BsonDocument("$mergeObjects", new BsonArray
                {
                    "$$variant",
                    new BsonDocument
                    {
                        ["description"] = LanguagesOf("$$variant.description"),
                        ["summary"] = LanguagesOf("$$variant.summary"),
                    },
                })),
            },
        }),
        condition);

    public static BsonDocument IsOfPluginOr(IEnumerable<string> packs, IEnumerable<string> except) =>
        new("$and", new BsonArray
        {
            new BsonDocument("$or", new BsonArray
            {
                new BsonDocument("$eq", new BsonArray { $"{Layer}.origin", nameof(PackOrigin.Plugin) }),
                IsOneOf(packs),
            }),
            new BsonDocument("$not", new BsonArray { IsOneOf(except) }),
        });

    private static BsonDocument IsOneOf(IEnumerable<string> packs) =>
        new("$in", new BsonArray { $"{Layer}.packId", new BsonArray(packs) });

    private static BsonDocument Of(BsonDocument layer, BsonDocument? condition = null) =>
        new("layers", Map(
            condition is null
                ? StoredLayers()
                : new BsonDocument("$filter", new BsonDocument { ["input"] = StoredLayers(), ["as"] = "layer", ["cond"] = condition }),
            "layer",
            layer));

    // Why: an old server wrote one entry per pack without layers, with the same field names.
    private static BsonDocument StoredLayers() =>
        new("$ifNull", new BsonArray
        {
            "$layers",
            new BsonArray
            {
                new BsonDocument("$mergeObjects", new BsonArray
                {
                    "$$ROOT",
                    new BsonDocument
                    {
                        ["origin"] = nameof(PackOrigin.ContentPack),
                        ["firstImportedAt"] = new BsonDateTime(0),
                        ["facetValues"] = new BsonDocument("$ifNull", new BsonArray { "$facetValues", new BsonArray() }),
                    },
                }),
            },
        });

    private static Dictionary<string, object> Fields(params string[] names) =>
        names.ToDictionary(name => name, object (name) => $"{Layer}.{name}", StringComparer.Ordinal);

    private static BsonDocument BooksIn(string list) =>
        Map(
            new BsonDocument("$filter", new BsonDocument
            {
                ["input"] = $"{Layer}.{list}",
                ["as"] = "item",
                ["cond"] = new BsonDocument("$eq", new BsonArray { "$$item.kind", nameof(SourceKind.Book) }),
            }),
            "item",
            "$$item.source");

    private static BsonDocument LanguagesOf(string text) =>
        new("$cond", new BsonArray
        {
            new BsonDocument("$eq", new BsonArray { new BsonDocument("$type", text), "object" }),
            new BsonDocument("$arrayToObject", Map(
                new BsonDocument("$objectToArray", text),
                "text",
                new BsonDocument { ["k"] = "$$text.k", ["v"] = EntryOutline.TextPlaceholder })),
            BsonNull.Value,
        });

    private static BsonDocument Map(BsonValue input, string name, BsonValue value) =>
        new("$map", new BsonDocument { ["input"] = input, ["as"] = name, ["in"] = value });
}
