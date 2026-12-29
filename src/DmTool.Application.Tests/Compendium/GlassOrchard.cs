using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Compendium;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Compendium.Queries.GetCompendiumFilters;
using DmTool.Application.Compendium.Queries.GetEntryRelations;
using DmTool.Application.Compendium.Queries.SearchCompendium;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Testing;

namespace DmTool.Application.Tests.Compendium;

internal sealed class GlassOrchard
{
    public const string Grafter = "glass-orchard:craft:grafter";
    public const string Beekeeper = "glass-orchard:craft:beekeeper";
    public const string Glazier = "glass-orchard:craft:glazier";
    public const string Lamplighter = "glass-orchard:craft:lamplighter";
    public const string HoneyLight = "glass-orchard:spell:honey-light";
    public const string OrchardLantern = "glass-orchard:lantern:orchard-lantern";
    public const string Espalier = "glass-orchard:path:espalier";
    public const string Book = "orchard-almanac";

    private static readonly string Plugin =
        Path.Combine(Repository.Root, "src", "packages", "plugin-api", "fixtures", "plugins", "glass-orchard", "dist");

    public static RuleSystemId System { get; } = RuleSystemId.From("glass-orchard");

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public HandlerContext Context { get; } = new();

    public static async Task<GlassOrchard> LoadAsync()
    {
        var orchard = new GlassOrchard();
        orchard.Context.Has(InstalledPlugin());
        orchard.Context.SourceAccess.System = System;
        orchard.Context.SourceAccess.ReadsEverything = true;
        var srd = Path.Combine(Plugin, "compendium", "glass-orchard-srd");
        await orchard.ImportAsync(
            File.ReadAllText(Path.Combine(srd, "pack.json")),
            Directory.GetFiles(Path.Combine(srd, "images")).ToDictionary(file => Path.GetFileName(file), File.ReadAllBytes));
        await orchard.ImportAsync(File.ReadAllText(Path.Combine(
            Repository.Root, "tooling", "verify", "fixtures", "content-packs", "glass-orchard-almanac", "pack.json")));

        return orchard;
    }

    public void UnlockTheAlmanac() => Context.SourceAccess.UnlockedBooks.Add(Book);

    public async Task ImportAsync(string pack, Dictionary<string, byte[]>? images = null) =>
        await new ImportContentPackCommandHandler(Context.ContentPackImporter, Context.WriteLock, Context.MigrationRuns)
            .Handle(new ImportContentPackCommand(pack, images ?? []), Token);

    public Task ImportExtrasAsync(params JsonObject[] entries) => ImportAsync(Pack("orchard-extras", "1.0.0", entries));

    public static string Pack(string id, string version, IEnumerable<JsonObject> entries, params JsonObject[] facets) =>
        Pack(id, version, entries, new { id, kind = "srd", name = new { en = "Extras", de = "Extras" }, license = "CC-BY-4.0" }, facets);

    public static string BookPack(string id, params JsonObject[] entries) =>
        Pack(id, "1.0.0", entries, new { id, kind = "book", name = new { en = id, de = id }, license = "proprietary" }, []);

    private static string Pack(
        string id, string version, IEnumerable<JsonObject> entries, object source, JsonObject[] facets) =>
        JsonSerializer.Serialize(new
        {
            manifest = new
            {
                id,
                system = "glass-orchard",
                version,
                schemaVersion = 1,
                name = new { en = "Extras", de = "Extras" },
                originalLanguage = "en",
                languages = new[] { "en", "de" },
                sources = new[] { source },
                facets,
            },
            entries = entries.Select(entry =>
            {
                entry["sources"] = new JsonArray(new JsonObject { ["source"] = id });
                return entry;
            }),
        });

    public static JsonObject Entry(string type, string slug, object? data = null, string? replaces = null)
    {
        var entry = new JsonObject
        {
            ["id"] = $"glass-orchard:{type}:{slug}",
            ["type"] = type,
            ["name"] = new JsonObject { ["en"] = slug, ["de"] = slug },
        };
        if (data is not null)
        {
            entry["data"] = JsonSerializer.SerializeToNode(data);
        }

        if (replaces is not null)
        {
            entry["replaces"] = new JsonArray($"glass-orchard:{type}:{replaces}");
        }

        return entry;
    }

    public async Task<IReadOnlyList<EntryRelationResponse>> RelationsAsync(
        string id, string locale = "en", string? preferredSource = null)
    {
        var handler = new GetEntryRelationsQueryHandler(
            Context.Compendium,
            Context.CompendiumEntryLookup,
            Context.EntryReplacementCatalog,
            Context.SourceAccess,
            Context.FacetCatalog,
            Context.Campaigns,
            Context.RulePluginSelection);
        var responses = await handler.Handle(new GetEntryRelationsQuery([id], locale, PreferredSource: preferredSource), Token);

        return responses.SingleOrDefault()?.Relations ?? [];
    }

    public async Task<IReadOnlyList<CompendiumFacetResponse>> FiltersAsync(string type, string locale = "en") =>
        (await Context.FiltersHandler.Handle(new GetCompendiumFiltersQuery(System.Value, type, locale), Token)).Facets;

    public async Task<CompendiumPageResponse> SearchAsync(string type, string facet, string value) =>
        await new SearchCompendiumQueryHandler(
                Context.Compendium,
                Context.CompendiumEntryLookup,
                Context.EntryReplacementCatalog,
                Context.SourceAccess,
                Context.FacetCatalog,
                Context.RarityCatalog,
                Context.EntryListOrderCatalog)
            .Handle(
                new SearchCompendiumQuery(System.Value, [type], Facets: [new SearchCompendiumFacet(facet, [value])]), Token);

    private static RulePlugin InstalledPlugin()
    {
        var manifest = File.ReadAllText(Path.Combine(Plugin, "manifest.json"));
        return RulePlugin.Install(
            PluginManifest.Create(
                System,
                PluginVersion.From("0.3.0"),
                ApiVersion.From("1.43"),
                new Dictionary<string, string> { ["en"] = "Glass Orchard", ["de"] = "Glasgarten" },
                ["en", "de"],
                "CC-BY-4.0"),
            manifest,
            File.ReadAllText(Path.Combine(Plugin, "system.js")),
            File.ReadAllText(Path.Combine(Plugin, "pack.json")),
            WorldFactory.CreatedAt);
    }
}
