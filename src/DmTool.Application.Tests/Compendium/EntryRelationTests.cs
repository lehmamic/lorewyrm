using System.Text.Json.Nodes;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Compendium.Queries.GetEntryRelations;
using DmTool.Domain.Compendium;
using static DmTool.Application.Tests.Compendium.GlassOrchard;

namespace DmTool.Application.Tests.Compendium;

public sealed class EntryRelationTests : IAsyncLifetime
{
    private GlassOrchard _orchard = null!;

    public async ValueTask InitializeAsync() => _orchard = await LoadAsync();

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task AnEntryNamesWhatItBelongsToInTheDeclaredOrder()
    {
        var relations = await _orchard.RelationsAsync(HoneyLight);

        Assert.Equal(["crafts", "season", "ring"], relations.Select(relation => relation.Facet));
        Assert.Equal(["Crafts", "Season", "Ring"], relations.Select(relation => relation.Label));
        Assert.Equal(
            [("Grafter", Grafter), ("Beekeeper", Beekeeper)], relations[0].Values.Select(value => (value.Label, value.EntryId!)));
        Assert.Equal([("Spring", null)], relations[1].Values.Select(value => (value.Label, value.EntryId)));
        Assert.Equal([("2", null)], relations[2].Values.Select(value => (value.Label, value.EntryId)));
    }

    [Fact]
    public async Task AnEntryListsWhatNamesItByName()
    {
        var relations = await _orchard.RelationsAsync(Beekeeper);

        Assert.Equal(
            [("spell.crafts", "Charms", 2), ("path.craft", "Paths", 1)],
            relations.Select(relation => (relation.Key, relation.Label, relation.TotalCount)));
        Assert.All(relations, relation => Assert.Null(relation.Facet));
        Assert.All(relations, relation => Assert.Null(relation.List));
        Assert.Equal(["Honey Light", "Smoke Lull"], relations[0].Values.Select(value => value.Label));
    }

    [Fact]
    public async Task AnEntryThatNothingNamesHasNoRelations() =>
        Assert.Empty(await _orchard.RelationsAsync(Glazier));

    [Theory]
    [InlineData(12, 12, false)]
    [InlineData(13, 0, true)]
    public async Task MoreThanTwelveEntriesAreCountedAndListedByTheFilter(int count, int named, bool isListed)
    {
        await _orchard.ImportExtrasAsync(
            [.. Enumerable.Range(1, count).Select(number => Entry("spell", $"pane-{number}", new { crafts = new[] { "glazier" } }))]);

        var relation = Assert.Single(await _orchard.RelationsAsync(Glazier));

        Assert.Equal((count, named), (relation.TotalCount, relation.Values.Count));
        Assert.Equal(isListed ? new EntryRelationListResponse("spell", "crafts", Glazier) : null, relation.List);
    }

    [Fact]
    public async Task TheListOfARelationFindsTheEntriesItCounts()
    {
        var relation = (await _orchard.RelationsAsync(Grafter))[0];

        var page = await _orchard.SearchAsync(relation.List!.Type, relation.List.Facet, relation.List.Value);

        Assert.Equal((14, 14), (relation.TotalCount, page.TotalCount));
    }

    [Fact]
    public async Task EntriesOfAClosedBookDoNotShowInAnyRelationFilterOrFacet()
    {
        var forward = (await _orchard.RelationsAsync(HoneyLight))[0];
        var reverse = await _orchard.RelationsAsync(Grafter);
        var options = (await _orchard.FiltersAsync("spell")).Single(facet => facet.Key == "crafts").Values;
        var found = (await _orchard.SearchAsync("spell", "crafts", Grafter)).Entries.Single(entry => entry.Id == HoneyLight);

        Assert.Equal(["Grafter", "Beekeeper"], forward.Values.Select(value => value.Label));
        Assert.Equal(2, forward.TotalCount);
        Assert.Equal([14, 2], reverse.Select(relation => relation.TotalCount));
        Assert.Equal(["Espalier", "Rootstock"], reverse[1].Values.Select(value => value.Label));
        Assert.Equal(
            [("Beekeeper", 2), ("Grafter", 14)], options.Select(option => (option.Label, option.Count)));
        Assert.Equal(["Grafter", "Beekeeper"], found.Facets.Single(facet => facet.Key == "crafts").Values);
    }

    [Fact]
    public async Task AnUnlockedBookAddsItsEntriesToThoseOfThePlugin()
    {
        _orchard.UnlockTheAlmanac();

        var forward = (await _orchard.RelationsAsync(HoneyLight))[0];
        var reverse = await _orchard.RelationsAsync(Grafter);
        var options = (await _orchard.FiltersAsync("spell")).Single(facet => facet.Key == "crafts").Values;

        Assert.Equal(["Grafter", "Beekeeper", "Lamplighter"], forward.Values.Select(value => value.Label));
        Assert.Equal([15, 3], reverse.Select(relation => relation.TotalCount));
        Assert.Equal(["Espalier", "Moon Graft", "Rootstock"], reverse[1].Values.Select(value => value.Label));
        Assert.Equal(
            [("Beekeeper", 2), ("Grafter", 15), ("Lamplighter", 1)], options.Select(option => (option.Label, option.Count)));
    }

    [Fact]
    public async Task ALockedEntryHasNoRelations() =>
        Assert.Empty(await _orchard.RelationsAsync("glass-orchard:path:moon-graft"));

    [Fact]
    public async Task NamesAndLabelsAreInTheAskedLanguage()
    {
        var forward = await _orchard.RelationsAsync(HoneyLight, "de");
        var reverse = await _orchard.RelationsAsync(Beekeeper, "de");
        var filter = (await _orchard.FiltersAsync("spell", "de")).Single(facet => facet.Key == "crafts");

        Assert.Equal(["Handwerke", "Jahreszeit", "Ring"], forward.Select(relation => relation.Label));
        Assert.Equal(["Veredlerin", "Imkerin"], forward[0].Values.Select(value => value.Label));
        Assert.Equal(["Zauberwerke", "Pfade"], reverse.Select(relation => relation.Label));
        Assert.Equal(["Honiglicht", "Rauchschlummer"], reverse[0].Values.Select(value => value.Label));
        Assert.Equal([(Beekeeper, "Imkerin"), (Grafter, "Veredlerin")], filter.Values.Select(value => (value.Value, value.Label)));
    }

    [Fact]
    public async Task OnlyTheFirstRelationOfAViewIsTheMainFilter()
    {
        var facets = await _orchard.FiltersAsync("spell");

        Assert.Equal([("crafts", true), ("season", false), ("ring", false)], facets.Select(facet => (facet.Key, facet.IsMain)));
    }

    [Theory]
    [InlineData(Beekeeper)]
    [InlineData("glass-orchard:craft:grafter")]
    public async Task AFilterFindsEveryEntryThatNamesTheValueAmongOthers(string craft)
    {
        var page = await _orchard.SearchAsync("spell", "crafts", craft);

        Assert.Contains(HoneyLight, page.Entries.Select(entry => entry.Id));
    }

    [Fact]
    public async Task ASlugAndAWholeIdAreStoredAsTheWholeId()
    {
        await _orchard.ImportExtrasAsync(Entry("spell", "pane", new { crafts = new object[] { "glazier", Grafter } }));

        Assert.Equal([Glazier, Grafter], CraftsOf("glass-orchard:spell:pane"));
    }

    [Theory]
    [InlineData("glass-orchard:path:espalier")]
    [InlineData("elsewhere:craft:grafter")]
    [InlineData("Not A Slug")]
    [InlineData(7)]
    public async Task AValueThatNamesNoEntryOfTheTypeIsNotRead(object value)
    {
        await _orchard.ImportExtrasAsync(Entry("spell", "pane", new { crafts = new[] { value } }));

        Assert.Empty(CraftsOf("glass-orchard:spell:pane"));
    }

    [Fact]
    public async Task ANameWithoutAnEntryIsLeftOut()
    {
        await _orchard.ImportExtrasAsync(Entry("spell", "pane", new { crafts = new[] { "glazier", "cooper" } }));

        var forward = (await _orchard.RelationsAsync("glass-orchard:spell:pane"))[0];
        var options = (await _orchard.FiltersAsync("spell")).Single(facet => facet.Key == "crafts").Values;

        Assert.Equal((1, "Glazier"), (forward.TotalCount, Assert.Single(forward.Values).Label));
        Assert.Equal(["Beekeeper", "Glazier", "Grafter"], options.Select(option => option.Label));
    }

    [Fact]
    public async Task AContentPackWithItsOwnFacetOfEntriesIsRefusedForAValueThatNamesNone()
    {
        var exception = await Assert.ThrowsAsync<ContentPackRejectedException>(
            () => _orchard.ImportAsync(Pack("orchard-extras", "1.0.0", [Entry("spell", "pane", new { patron = Espalier })], Patron("craft"))));

        Assert.Equal(
            ["glass-orchard:spell:pane: data.patron is a facet of entries and must name a craft by its id or slug, or a list of them"],
            exception.Problems);
    }

    [Fact]
    public async Task AFormerIdLeadsToTheEntryThatReplacesIt()
    {
        await _orchard.ImportAsync(Pack("orchard-guild", "1.0.0", [Entry("craft", "chandler")]));
        await _orchard.ImportExtrasAsync(Entry("spell", "wick", new { crafts = new[] { "chandler" } }));
        await _orchard.ImportAsync(Pack("orchard-guild", "1.1.0", [Entry("craft", "candlemaker", replaces: "chandler")]));
        const string Former = "glass-orchard:craft:chandler";
        const string Current = "glass-orchard:craft:candlemaker";

        var forward = Assert.Single((await _orchard.RelationsAsync("glass-orchard:spell:wick"))[0].Values);
        var reverse = Assert.Single(await _orchard.RelationsAsync(Current));
        var option = (await _orchard.FiltersAsync("spell")).Single(facet => facet.Key == "crafts")
            .Values.Single(value => value.Value == Current);

        Assert.Equal(("candlemaker", Current), (forward.Label, forward.EntryId));
        Assert.Equal(["wick"], reverse.Values.Select(value => value.Label));
        Assert.Equal(1, option.Count);
        Assert.Equal(1, (await _orchard.SearchAsync("spell", "crafts", Current)).TotalCount);
        Assert.Equal(1, (await _orchard.SearchAsync("spell", "crafts", Former)).TotalCount);
    }

    [Fact]
    public async Task AFilterByAnEntryOfAClosedBookFindsNothing()
    {
        var closed = await _orchard.SearchAsync("spell", "crafts", Lamplighter);
        _orchard.UnlockTheAlmanac();
        var open = await _orchard.SearchAsync("spell", "crafts", Lamplighter);

        Assert.Equal((0, 1), (closed.TotalCount, open.TotalCount));
    }

    [Fact]
    public async Task ThePreferredBookOfAnEntryDoesNotChangeWhatNamesIt()
    {
        await _orchard.ImportAsync(BookPack("early-almanac", Entry("spell", "pane", new { crafts = new[] { "glazier" } })));
        await _orchard.ImportAsync(BookPack("late-almanac", Entry("spell", "pane", new { crafts = new[] { "beekeeper" } })));
        _orchard.Context.SourceAccess.Order = ["late-almanac", "early-almanac"];

        var relations = await _orchard.RelationsAsync(Glazier, preferredSource: "early-almanac");
        var own = await _orchard.RelationsAsync("glass-orchard:spell:pane", preferredSource: "early-almanac");

        Assert.Empty(relations);
        Assert.Equal(0, (await _orchard.SearchAsync("spell", "crafts", Glazier)).TotalCount);
        Assert.Equal("Glazier", Assert.Single(own[0].Values).Label);
    }

    [Fact]
    public async Task ARemovedEntryDoesNotSayWhatNamesIt()
    {
        await _orchard.ImportAsync(Pack("orchard-guild", "1.0.0", [Entry("craft", "cooper"), Entry("craft", "chandler")]));
        await _orchard.ImportExtrasAsync(Entry("spell", "wick", new { crafts = new[] { "chandler" } }));
        Assert.Single(await _orchard.RelationsAsync("glass-orchard:craft:chandler"));

        await _orchard.ImportAsync(Pack("orchard-guild", "1.1.0", [Entry("craft", "cooper")]));

        Assert.Empty(await _orchard.RelationsAsync("glass-orchard:craft:chandler"));
    }

    [Fact]
    public async Task AFacetNamesEntriesWhenOnePackSaysSo()
    {
        await _orchard.ImportAsync(Pack("a-orchard", "1.0.0", [Entry("spell", "wick", new { patron = "cooper" })], Patron(null)));
        await _orchard.ImportAsync(
            Pack("b-orchard", "1.0.0", [Entry("spell", "pane", new { patron = "lamplighter" })], Patron("craft")));

        Assert.DoesNotContain(await _orchard.FiltersAsync("spell"), facet => facet.Key == "patron");
    }

    private static JsonObject Patron(string? entryType)
    {
        var facet = new JsonObject
        {
            ["type"] = "spell",
            ["key"] = "patron",
            ["label"] = new JsonObject { ["en"] = "Patron", ["de"] = "Gönner" },
        };
        if (entryType is not null)
        {
            facet["entryType"] = entryType;
        }

        return facet;
    }

    private IReadOnlyList<string> CraftsOf(string id) =>
    [
        .. _orchard.Context.Compendium.All.Single(entry => entry.Id == CompendiumEntryId.From(id))
            .Layers.Single().Facets.Where(facet => facet.Key == "crafts").Select(facet => facet.Value),
    ];
}
