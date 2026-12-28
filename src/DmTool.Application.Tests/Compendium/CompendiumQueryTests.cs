using System.Text.Json;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Compendium.Queries.CheckPrerequisites;
using DmTool.Application.Compendium.Queries.GetCompendiumEntries;
using DmTool.Application.Compendium.Queries.GetCompendiumFilters;
using DmTool.Application.Compendium.Queries.GetEntryRelations;
using DmTool.Application.Compendium.Queries.SearchCompendium;
using DmTool.Application.Exceptions;
using DmTool.Domain;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Testing;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Compendium;

public sealed class CompendiumQueryTests : IAsyncLifetime
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();

    public async ValueTask InitializeAsync()
    {
        var import = new ImportContentPackCommandHandler(_context.ContentPackImporter, _context.WriteLock, _context.MigrationRuns);
        foreach (var name in new[] { SampleContentPack.Dnd, SampleContentPack.Mausritter })
        {
            var sample = SampleContentPack.Load(name);
            await import.Handle(new ImportContentPackCommand(sample.Pack, sample.Images), Token);
        }
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task SearchReturnsOnlyEntriesOfTheGivenSystem()
    {
        _context.SourceAccess.UnlockedBooks.Add("sample-book");

        var page = await Search(new SearchCompendiumQuery("mausritter"));

        Assert.Equal(["mausritter:item:twig-spear"], page.Entries.Select(entry => entry.Id));
        Assert.Equal(1, page.TotalCount);
    }

    [Fact]
    public async Task SearchFiltersByTypeAndText()
    {
        _context.SourceAccess.UnlockedBooks.Add("sample-book");

        var spells = await Search(new SearchCompendiumQuery("dnd-2024", Types: ["spell"]));
        var frost = await Search(new SearchCompendiumQuery("dnd-2024", Text: "frost"));

        Assert.Equal(["dnd-2024:spell:ember-dart", "dnd-2024:spell:frost-veil"], spells.Entries.Select(entry => entry.Id));
        Assert.Equal(["dnd-2024:spell:frost-veil"], frost.Entries.Select(entry => entry.Id));
    }

    [Fact]
    public async Task SearchPages()
    {
        _context.SourceAccess.UnlockedBooks.Add("sample-book");

        var first = await Search(new SearchCompendiumQuery("dnd-2024", Limit: 2));
        var last = await Search(new SearchCompendiumQuery("dnd-2024", Offset: 4, Limit: 2));

        Assert.Equal((2, 5, true), (first.Entries.Count, first.TotalCount, first.HasNextPage));
        Assert.Equal((1, false), (last.Entries.Count, last.HasNextPage));
    }

    [Fact]
    public async Task SearchRejectsAMalformedSystemId() =>
        await Assert.ThrowsAsync<InvalidInputException>(async () => await Search(new SearchCompendiumQuery("Not a system")));

    [Fact]
    public async Task ByIdsResolvesAcrossSystemsInTheRequestedOrder()
    {
        var entries = await ByIds("mausritter:item:twig-spear", "dnd-2024:monster:cave-toad", "dnd-2024:spell:unknown");

        Assert.Equal(["mausritter:item:twig-spear", "dnd-2024:monster:cave-toad"], entries.Select(entry => entry.Id));
    }

    [Fact]
    public async Task ByIdsRejectsMalformedIds() =>
        await Assert.ThrowsAsync<InvalidInputException>(async () => await ByIds("fire bolt"));

    [Fact]
    public async Task ShowsTheBookTextInTheRequestedLanguageWhenTheBookIsUnlocked()
    {
        _context.SourceAccess.UnlockedBooks.Add("sample-book");

        var veil = (await ByIdsIn("de", "dnd-2024:spell:frost-veil")).Single();

        Assert.Equal(("Frostschleier", "Ein Frostschleier legt sich um dich. Buchtext.", "de", "sample-book", false),
            (veil.Name, veil.Description, veil.Language, veil.TextSource, veil.Restricted));
    }

    [Fact]
    public async Task ShowsTheSrdVariantWhenTheBookIsLocked()
    {
        var veil = (await ByIdsIn("de", "dnd-2024:spell:frost-veil")).Single();

        Assert.Equal(("Ein Frostschleier legt sich um dich. Offener Text.", "sample-srd"), (veil.Description, veil.TextSource));
    }

    [Fact]
    public async Task ShowsOnlyTheNameOfALockedBookEntry()
    {
        var toad = (await ByIdsIn("en", "dnd-2024:monster:cave-toad")).Single();

        Assert.Equal(("Cave Toad", null, true, null), (toad.Name, toad.Description, toad.Restricted, toad.ImageId));
        Assert.All(
            [toad.Data, toad.Choices, toad.Grants, toad.Rolls, toad.Progression, toad.Prerequisites, toad.Params, toad.Capacity],
            Assert.Null);
        Assert.Empty(toad.Tags);
    }

    [Fact]
    public async Task SearchLeavesOutLockedBookEntriesAndDoesNotCountThem()
    {
        var page = await Search(new SearchCompendiumQuery("dnd-2024"));
        var toad = await Search(new SearchCompendiumQuery("dnd-2024", Text: "toad"));

        Assert.Equal(
            ["dnd-2024:spell:ember-dart", "dnd-2024:spell:frost-veil", "dnd-2024:rule:sample-rule"],
            page.Entries.Select(entry => entry.Id));
        Assert.Equal((3, false), (page.TotalCount, page.HasNextPage));
        Assert.Equal((0, 0), (toad.Entries.Count, toad.TotalCount));
    }

    [Fact]
    public async Task UnlockedBooksAreOnlyOpenInTheirCampaign()
    {
        _context.SourceAccess.UnlockedBooks.Add("sample-book");

        var page = await new SearchCompendiumQueryHandler(_context.Compendium, _context.CompendiumEntryLookup, _context.EntryReplacementCatalog, _context.SourceAccess, _context.FacetCatalog, _context.RarityCatalog, _context.EntryListOrderCatalog)
            .Handle(new SearchCompendiumQuery("dnd-2024"), Token);
        var toad = (await new GetCompendiumEntriesQueryHandler(_context.CompendiumEntryLookup, _context.EntryReplacementCatalog, _context.SourceAccess, _context.FacetCatalog, _context.RarityCatalog)
            .Handle(new GetCompendiumEntriesQuery(["dnd-2024:monster:cave-toad"]), Token)).Single();

        Assert.Equal(3, page.TotalCount);
        Assert.True(toad.Restricted);
    }

    [Fact]
    public async Task ShowsTheRuleDataOfAnUnlockedBookEntry()
    {
        _context.SourceAccess.UnlockedBooks.Add("sample-book");

        var toad = (await ByIdsIn("en", "dnd-2024:monster:cave-toad")).Single();

        Assert.Contains("\"bite\"", toad.Rolls, StringComparison.Ordinal);
        Assert.NotNull(toad.Data);
    }

    [Fact]
    public async Task ShowsTheImageOfAnUnlockedBookEntry()
    {
        _context.SourceAccess.UnlockedBooks.Add("sample-book");

        var toad = (await ByIdsIn("de", "dnd-2024:monster:cave-toad")).Single();

        Assert.NotNull(toad.ImageId);
        Assert.Equal("Eine bleiche Kröte", toad.ImageAlt);
    }

    [Fact]
    public async Task FallsBackToTheOriginalLanguageForUntranslatedEntries()
    {
        var rule = (await ByIdsIn("de", "dnd-2024:rule:sample-rule")).Single();

        Assert.Equal(("Sample Rule", "en"), (rule.Name, rule.Language));
    }

    [Fact]
    public async Task NamesTheLanguageOfTheSummaryApartFromTheOneOfTheDescription()
    {
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(
            "dnd-2024:spell:moth-light",
            description: CompendiumEntryFactory.Text("Open text."),
            summary: CompendiumEntryFactory.Text("Short.", "Kurz.")));
        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);

        var light = (await ByIdsIn("de", "dnd-2024:spell:moth-light")).Single();

        Assert.Equal(("Open text.", "en", "Kurz.", "de"), (light.Description, light.Language, light.Summary, light.SummaryLanguage));
    }

    [Fact]
    public async Task ReportsTheUnmetPrerequisites()
    {
        _context.SourceAccess.UnlockedBooks.Add("sample-book");

        var check = (await Check(Character(intelligence: 12), "dnd-2024:feat:keen-caster")).Single();

        Assert.True(check.Found);
        Assert.False(check.Met);
        Assert.Equal(["int at least 13", "has dnd-2024:spell:ember-dart"], check.Unmet.Select(unmet => unmet.Description));
        Assert.Equal("""{"value":"int","min":13}""", check.Unmet[0].Condition);
    }

    [Fact]
    public async Task PrerequisitesAreMetByValuesAndEntries()
    {
        _context.SourceAccess.UnlockedBooks.Add("sample-book");

        var checks = await Check(
            Character(intelligence: 14, "dnd-2024:spell:ember-dart"), "dnd-2024:feat:keen-caster", "dnd-2024:spell:frost-veil", "dnd-2024:feat:unknown");

        Assert.Equal([(true, true), (true, true), (false, false)], checks.Select(check => (check.Found, check.Met)));
    }

    [Fact]
    public async Task PrerequisitesAreMetByAdditions()
    {
        _context.SourceAccess.UnlockedBooks.Add("sample-book");
        var character = JsonDocument.Parse("""
            {
              "systemId": "dnd-2024",
              "values": { "int": 14 },
              "choices": {},
              "entries": [],
              "additions": [{ "id": "dnd-2024:spell:ember-dart" }]
            }
            """).RootElement;

        var check = (await Check(character, "dnd-2024:feat:keen-caster")).Single();

        Assert.True(check.Met);
    }

    [Fact]
    public async Task DoesNotRevealThePrerequisitesOfALockedBookEntry()
    {
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(
            "dnd-2024:feat:book-feat", prerequisites: """{"value":"int","min":13}"""));

        var check = (await Check(Character(intelligence: 8), "dnd-2024:feat:book-feat")).Single();

        Assert.Equal((false, false), (check.Found, check.Met));
        Assert.Empty(check.Unmet);
    }

    [Fact]
    public async Task RejectsAnInvalidCharacter() =>
        await Assert.ThrowsAsync<InvalidInputException>(async () =>
            await Check(JsonDocument.Parse("""{"values":{}}""").RootElement, "dnd-2024:feat:keen-caster"));

    [Fact]
    public async Task SearchCombinesTheValuesOfAFacetWithOrAndSeveralFacetsWithAnd()
    {
        var both = await Search(Spells(new SearchCompendiumFacet("level", ["0", "1"])));
        var one = await Search(Spells(new SearchCompendiumFacet("level", ["0", "1"]), new SearchCompendiumFacet("school", ["abjuration"])));
        var none = await Search(Spells(new SearchCompendiumFacet("level", ["0"]), new SearchCompendiumFacet("school", ["abjuration"])));

        Assert.Equal((2, 1, 0), (both.TotalCount, one.TotalCount, none.TotalCount));
        Assert.Equal("dnd-2024:spell:frost-veil", one.Entries[0].Id);
    }

    [Fact]
    public async Task EntriesCarryTheirFacetsWithLocalizedLabels()
    {
        var dart = (await ByIdsIn("de", "dnd-2024:spell:ember-dart")).Single();
        var toad = (await ByIdsIn("de", "dnd-2024:monster:cave-toad")).Single();

        Assert.Equal(
            [("level", "Grad", "Zaubertrick"), ("school", "Schule", "Hervorrufung")],
            dart.Facets.Select(facet => (facet.Key, facet.Label, Assert.Single(facet.Values))));
        Assert.Empty(toad.Facets);
    }

    [Fact]
    public async Task FiltersCountOnlyOpenEntries()
    {
        var locked = await Filters("monster");
        _context.SourceAccess.UnlockedBooks.Add("sample-book");
        var open = await Filters("monster");

        Assert.Equal([("rule", 1), ("spell", 2)], locked.Types.Select(type => (type.Type, type.Count)));
        Assert.Empty(locked.Facets);
        Assert.Equal(["feat", "monster", "rule", "spell"], open.Types.Select(type => type.Type));
        Assert.Equal(("cr", "1/4", 1), (open.Facets[0].Key, open.Facets[0].Values[0].Value, open.Facets[0].Values[0].Count));
    }

    [Fact]
    public async Task FacetValuesWithoutLabelAreSortedAsNumbers()
    {
        _context.SourceAccess.UnlockedBooks.Add("sample-book");
        foreach (var rating in new[] { "10", "2", "1/2" })
        {
            _context.Compendium.Seed(CompendiumEntryFactory.Entry(
                $"dnd-2024:monster:cr-{rating.Replace('/', '-')}", facets: [new EntryFacet("cr", rating)]));
        }

        var filters = await Filters("monster");

        Assert.Equal(["1/4", "1/2", "2", "10"], filters.Facets.Single().Values.Select(value => value.Value));
    }

    [Theory]
    [InlineData(false, "Second")]
    [InlineData(true, "Preview")]
    public async Task TheFacetsOfTheHighestInstalledReleaseCount(bool prefersPrereleases, string label)
    {
        _context.Updates = new PluginUpdatePolicy(prefersPrereleases);
        foreach (var (version, name) in new[] { ("1.0.0", "First"), ("2.0.0", "Second"), ("3.0.0-beta.1", "Preview") })
        {
            _context.Has(Plugin(version, pack: FacetPack(Facet("spell", "level", name))));
        }

        Assert.Equal(label, (await Filters("spell")).Facets.Single(facet => facet.Key == "level").Label);
    }

    [Fact]
    public async Task ThePluginWinsOverThePackThatOnlyAddsLabels()
    {
        _context.Has(Plugin("1.0.0", pack: FacetPack(
            Facet("spell", "school", "School of magic", """{"abjuration":{"en":"Warding"}}"""),
            Facet("spell", "level", "Spell level", """{"1":{"en":"First"}}"""))));

        var filters = await Filters("spell");
        var dart = (await ByIds("dnd-2024:spell:ember-dart")).Single();

        Assert.Equal(["School of magic", "Spell level"], filters.Facets.Select(facet => facet.Label));
        Assert.Equal(["Warding", "Evocation"], filters.Facets[0].Values.Select(value => value.Label));
        Assert.Equal(["Cantrip", "First"], filters.Facets[1].Values.Select(value => value.Label));
        Assert.Equal(["Evocation", "Cantrip"], dart.Facets.Select(facet => Assert.Single(facet.Values)));
    }

    [Fact]
    public async Task TheLabelsOfSeveralPacksForTheSameFacetAreAllKept()
    {
        await SeedPack("a-pack", new FacetDefinition(
            "spell",
            "school",
            CompendiumEntryFactory.Text("Other"),
            [new("illusion", CompendiumEntryFactory.Text("Trickery")), new("evocation", CompendiumEntryFactory.Text("Force"))]));
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(
            "dnd-2024:spell:mirage", "a-pack", [new EntrySource("sample-srd", SourceKind.Srd, null)], facets: [new EntryFacet("school", "illusion")]));

        var school = (await Filters("spell")).Facets.Single(facet => facet.Key == "school");

        Assert.Equal("Other", school.Label);
        Assert.Equal(["Trickery", "Force", "Abjuration"], school.Values.Select(value => value.Label));
    }

    [Fact]
    public async Task ChallengeRatingsAreSortedAsNumbersWhenOnlyFractionsHaveALabel()
    {
        _context.SourceAccess.UnlockedBooks.Add("sample-book");
        _context.Has(Plugin("1.0.0", pack: FacetPack(Facet(
            "monster", "cr", "Challenge", """{"0.5":{"en":"1/2"},"0.125":{"en":"1/8"}}"""))));
        foreach (var rating in new[] { "10", "0.5", "2", "0", "0.125" })
        {
            _context.Compendium.Seed(CompendiumEntryFactory.Entry(
                $"dnd-2024:monster:cr-{rating.Replace('.', '-')}", facets: [new EntryFacet("cr", rating)]));
        }

        var ratings = (await Filters("monster")).Facets.Single();

        Assert.Equal(["0", "1/8", "1/4", "1/2", "2", "10"], ratings.Values.Select(value => value.Label));
    }

    private Task SeedPack(string id, params FacetDefinition[] facets) =>
        _context.ContentPacks.SaveAsync(
            new ContentPack(
                ContentPackId.From(id),
                RuleSystemCatalog.DnD2024,
                "1.0.0",
                "en",
                ["en"],
                [new ContentSource("sample-srd", SourceKind.Srd, CompendiumEntryFactory.Text("SRD"), "CC-BY-4.0", null)],
                "hash",
                1,
                WorldFactory.CreatedAt,
                facets),
            Token);

    [Fact]
    public async Task WithoutRelationsThereIsNoMainFilterAndNoRelation()
    {
        _context.Has(Plugin("1.0.0", pack: FacetPack(Facet("spell", "level", "Spell level"))));

        var relations = await new GetEntryRelationsQueryHandler(
                _context.Compendium,
                _context.CompendiumEntryLookup,
                _context.EntryReplacementCatalog,
                _context.SourceAccess,
                _context.FacetCatalog,
                _context.Campaigns,
                _context.RulePluginSelection)
            .Handle(new GetEntryRelationsQuery(["dnd-2024:spell:frost-veil"]), Token);

        Assert.Empty(Assert.Single(relations).Relations);
        Assert.All((await Filters("spell")).Facets, facet => Assert.False(facet.IsMain));
    }

    private static SearchCompendiumQuery Spells(params SearchCompendiumFacet[] facets) =>
        new("dnd-2024", Types: ["spell"], Facets: facets);

    private async Task<Application.Compendium.CompendiumFiltersResponse> Filters(string type)
    {
        _context.SourceAccess.ReadsEverything = true;
        return await _context.FiltersHandler.Handle(new GetCompendiumFiltersQuery("dnd-2024", type), Token);
    }

    private static JsonElement Character(int intelligence, params string[] entries) =>
        JsonSerializer.SerializeToElement(new
        {
            systemId = "dnd-2024",
            values = new Dictionary<string, int> { ["int"] = intelligence },
            choices = new Dictionary<string, object>(),
            entries = entries.Select(id => new { id }),
        });

    private async Task<Application.Compendium.CompendiumPageResponse> Search(SearchCompendiumQuery query) =>
        await new SearchCompendiumQueryHandler(_context.Compendium, _context.CompendiumEntryLookup, _context.EntryReplacementCatalog, _context.SourceAccess, _context.FacetCatalog, _context.RarityCatalog, _context.EntryListOrderCatalog)
            .Handle(query with { CampaignId = _context.SourceAccess.CampaignWithBooks }, Token);

    private Task<IReadOnlyList<Application.Compendium.CompendiumEntryResponse>> ByIds(params string[] ids) => ByIdsIn("en", ids);

    private async Task<IReadOnlyList<Application.Compendium.CompendiumEntryResponse>> ByIdsIn(string locale, params string[] ids) =>
        await new GetCompendiumEntriesQueryHandler(_context.CompendiumEntryLookup, _context.EntryReplacementCatalog, _context.SourceAccess, _context.FacetCatalog, _context.RarityCatalog)
            .Handle(new GetCompendiumEntriesQuery(ids, locale, _context.SourceAccess.CampaignWithBooks), Token);

    private async Task<IReadOnlyList<Application.Compendium.PrerequisiteCheckResponse>> Check(JsonElement character, params string[] ids) =>
        await new CheckPrerequisitesQueryHandler(_context.CompendiumEntryLookup, _context.EntryReplacementCatalog, _context.SourceAccess)
            .Handle(new CheckPrerequisitesQuery(ids, character, _context.SourceAccess.CampaignWithBooks), Token);
}
