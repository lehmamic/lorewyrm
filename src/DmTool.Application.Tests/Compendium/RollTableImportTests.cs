using System.Text.Json.Nodes;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Compendium.Queries.SearchCompendium;
using DmTool.Domain.Compendium;
using DmTool.Testing;

namespace DmTool.Application.Tests.Compendium;

public sealed class RollTableImportTests
{
    private const string Hoard = "dnd-2024:table:hoard";
    private const string Trinkets = "dnd-2024:table:trinkets";
    private const string Rope = "dnd-2024:item:rope";

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();

    [Fact]
    public async Task StoresTheTableOfAnEntry()
    {
        await Import(Pack("first", Table(Hoard, Result("entry", Rope)), Item(Rope)));

        var stored = _context.Compendium.All.Single(entry => entry.Id.Value == Hoard).MainLayer.Rules.RollTable;
        Assert.Contains("\"dice\"", stored, StringComparison.Ordinal);
    }

    [Fact]
    public async Task ABrokenTableRejectsThePack()
    {
        var table = Table(Hoard, Result("table", Hoard));

        var exception = await Assert.ThrowsAsync<ContentPackRejectedException>(async () => await Import(Pack("first", table)));

        Assert.Equal([$"tables form a circle: {Hoard} -> {Hoard}"], exception.Problems);
    }

    [Fact]
    public async Task AnEntryThatNoInstalledPackHasWarns()
    {
        var response = await Import(Pack("first", Table(Hoard, Result("entry", Rope), Result("table", Trinkets))));

        Assert.Equal(
            [
                $"table '{Hoard}' names '{Rope}', which no installed pack has",
                $"table '{Hoard}' names '{Trinkets}', which no installed pack has",
            ],
            response.Warnings);
    }

    [Fact]
    public async Task WhatAnInstalledPackHasByItsIdOrAFormerOneDoesNotWarn()
    {
        var rope = Item("dnd-2024:item:hemp-rope");
        rope["replaces"] = new JsonArray(Rope);
        await Import(Pack("first", rope));

        var response = await Import(Pack("second", Table(Hoard, Result("entry", Rope))));

        Assert.Empty(response.Warnings);
    }

    [Fact]
    public async Task ARollOnAnEntryOfAnotherPackWithoutATableWarns()
    {
        await Import(Pack("first", Item(Rope)));

        var response = await Import(Pack("second", Table(Hoard, Result("table", Rope))));

        Assert.Equal([$"table '{Hoard}' rolls on '{Rope}', which is no table"], response.Warnings);
    }

    [Fact]
    public async Task ACircleAcrossPacksRejectsThePack()
    {
        await Import(Pack("first", Table(Trinkets, Result("table", Hoard))));

        var exception = await Assert.ThrowsAsync<ContentPackRejectedException>(
            async () => await Import(Pack("second", Table(Hoard, Result("table", Trinkets)))));

        Assert.Equal([$"tables form a circle: {Hoard} -> {Trinkets} -> {Hoard}"], exception.Problems);
    }

    [Fact]
    public async Task ASearchForRollTablesFindsOnlyThemAlsoWhenUnlisted()
    {
        var table = Table(Hoard, Result("entry", Rope));
        table["unlisted"] = true;
        await Import(Pack("first", table, Item(Rope)));

        var page = await new SearchCompendiumQueryHandler(
                _context.Compendium,
                _context.CompendiumEntryLookup,
                _context.EntryReplacementCatalog,
                _context.SourceAccess,
                _context.FacetCatalog,
                _context.RarityCatalog,
                _context.EntryListOrderCatalog)
            .Handle(new SearchCompendiumQuery("dnd-2024", HideUnlisted: true, OnlyRollTables: true), Token);

        Assert.Equal([Hoard], page.Entries.Select(entry => entry.Id));
    }

    [Fact]
    public async Task AReaderWithoutTheBookGetsNoTable()
    {
        await Import(PackOf("first", "book", Table(Hoard, Result("entry", Rope))));
        var entry = _context.Compendium.All.Single();

        Assert.Null(entry.Read(SourceAccess.OnlyOpen).Rules.RollTable);
    }

    private static JsonObject Result(string kind, string id) => new() { [kind] = id };

    private static JsonObject Item(string id) => Entry(id, "item");

    private static JsonObject Table(string id, params JsonObject[] results)
    {
        var table = Entry(id, "table");
        table["rollTable"] = new JsonObject
        {
            ["dice"] = "1d1",
            ["rows"] = new JsonArray(new JsonObject { ["when"] = 1, ["results"] = new JsonArray([.. results]) }),
        };
        return table;
    }

    private static JsonObject Entry(string id, string type) => new()
    {
        ["id"] = id,
        ["type"] = type,
        ["name"] = new JsonObject { ["en"] = id, ["de"] = id },
        ["sources"] = new JsonArray(new JsonObject { ["source"] = "sample-book" }),
    };

    private static JsonObject Pack(string id, params JsonObject[] entries) => PackOf(id, "srd", entries);

    private static JsonObject PackOf(string id, string kind, params JsonObject[] entries) => new()
    {
        ["manifest"] = new JsonObject
        {
            ["id"] = id,
            ["system"] = "dnd-2024",
            ["version"] = "1.0.0",
            ["schemaVersion"] = 1,
            ["originalLanguage"] = "en",
            ["languages"] = new JsonArray("en", "de"),
            ["sources"] = new JsonArray(new JsonObject
            {
                ["id"] = "sample-book",
                ["kind"] = kind,
                ["name"] = new JsonObject { ["en"] = "Sample", ["de"] = "Beispiel" },
                ["license"] = "proprietary",
            }),
        },
        ["entries"] = new JsonArray([.. entries]),
    };

    private async Task<ImportContentPackResponse> Import(JsonObject pack) =>
        await new ImportContentPackCommandHandler(_context.ContentPackImporter, _context.WriteLock, _context.MigrationRuns)
            .Handle(new ImportContentPackCommand(pack.ToJsonString(), new Dictionary<string, byte[]>()), Token);
}
