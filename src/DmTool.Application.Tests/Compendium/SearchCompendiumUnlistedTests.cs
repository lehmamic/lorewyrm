using DmTool.Application.Compendium.Queries.GetCompendiumFilters;
using DmTool.Application.Compendium.Queries.SearchCompendium;
using DmTool.Domain.Compendium;
using DmTool.Testing;

namespace DmTool.Application.Tests.Compendium;

public sealed class SearchCompendiumUnlistedTests
{
    private const string Lamp = "dnd-2024:item:lamp";
    private const string LampPlusOne = "dnd-2024:item:lamp-plus-1";
    private const string Wick = "dnd-2024:spell:wick";

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();

    public SearchCompendiumUnlistedTests()
    {
        Seed(Lamp, isUnlisted: false, "Lamp");
        Seed(LampPlusOne, isUnlisted: true, "Lamp +1");
        Seed(Wick, isUnlisted: true, "Wick");
    }

    [Fact]
    public async Task TheDefaultListLeavesOutUnlistedEntriesAlsoWithinTypes()
    {
        Assert.Equal([Lamp], await SearchAsync(new SearchCompendiumQuery("dnd-2024", HideUnlisted: true)));
        Assert.Equal([Lamp], await SearchAsync(new SearchCompendiumQuery("dnd-2024", ["item"], HideUnlisted: true)));
        Assert.Equal([Lamp], await SearchAsync(new SearchCompendiumQuery(
            "dnd-2024", Text: " ", Facets: [new SearchCompendiumFacet("glow", [])], Tags: [], AnyTags: [], HideUnlisted: true)));
    }

    [Fact]
    public async Task ASearchOrAFilterShowsUnlistedEntries()
    {
        var narrowed = new SearchCompendiumQuery("dnd-2024", ["item"], HideUnlisted: true);

        Assert.Equal([Lamp, LampPlusOne], await SearchAsync(narrowed with { Text = "lamp" }));
        Assert.Equal([Lamp, LampPlusOne], await SearchAsync(narrowed with { Facets = [new SearchCompendiumFacet("glow", ["warm"])] }));
        Assert.Equal([Lamp, LampPlusOne], await SearchAsync(narrowed with { Tags = ["light"] }));
        Assert.Equal([Lamp, LampPlusOne], await SearchAsync(narrowed with { AnyTags = ["light"] }));
    }

    [Fact]
    public async Task ACallerThatDoesNotAskForItGetsEveryEntry() =>
        Assert.Equal([Lamp, LampPlusOne, Wick], await SearchAsync(new SearchCompendiumQuery("dnd-2024")));

    [Fact]
    public async Task TheFiltersCountAllAndListedEntriesPerType()
    {
        var filters = await _context.FiltersHandler.Handle(new GetCompendiumFiltersQuery("dnd-2024"), Token);

        Assert.Equal(
            [("item", 2, 1), ("spell", 1, 0)],
            filters.Types.Select(type => (type.Type, type.Count, type.ListedCount)));
    }

    [Fact]
    public async Task AnImportedPackMarksItsUnlistedEntriesAndTheirCollectiveEntryLinksThem()
    {
        var orchard = await GlassOrchard.LoadAsync();

        var filters = await orchard.Context.FiltersHandler.Handle(
            new GetCompendiumFiltersQuery(GlassOrchard.System.Value, "lantern"), Token);
        var variants = Assert.Single(
            await orchard.RelationsAsync(GlassOrchard.OrchardLantern), relation => relation.Key == "lantern.base");

        var lanterns = Assert.Single(filters.Types, type => type.Type == "lantern");
        Assert.Equal((5, 2), (lanterns.Count, lanterns.ListedCount));
        Assert.Equal(
            [("amber", 1), ("moss", 2), ("frost", 1)],
            filters.Facets.Single(facet => facet.Key == "glow").Values.Select(value => (value.Value, value.Count)));
        Assert.Equal(
            ("Variants", "Orchard Lantern +1, Orchard Lantern +2, Orchard Lantern +3"),
            (variants.Label, string.Join(", ", variants.Values.Select(value => value.Label))));
    }

    private void Seed(string id, bool isUnlisted, string name) =>
        _context.Compendium.Seed(CompendiumEntryFactory.Layered(
            id,
            CompendiumEntryFactory.SrdLayer(name: CompendiumEntryFactory.Text(name), tags: ["light"]) with
            {
                IsUnlisted = isUnlisted,
                Facets = [new EntryFacet("glow", "warm")],
            }));

    private async Task<IReadOnlyList<string>> SearchAsync(SearchCompendiumQuery query) =>
        (await new SearchCompendiumQueryHandler(
                _context.Compendium,
                _context.CompendiumEntryLookup,
                _context.EntryReplacementCatalog,
                _context.SourceAccess,
                _context.FacetCatalog,
                _context.RarityCatalog,
                _context.EntryListOrderCatalog)
            .Handle(query, Token))
            .Entries.Select(entry => entry.Id).ToArray();
}
