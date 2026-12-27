using System.Text.Json;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Images;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Characters;
using DmTool.Application.Compendium.Queries.CheckPrerequisites;
using DmTool.Application.Compendium.Queries.DescribeEntryRolls;
using DmTool.Application.Compendium.Queries.GetCompendiumEntries;
using DmTool.Application.Compendium.Queries.GetCompendiumFilters;
using DmTool.Application.Images.Queries.GetImage;
using DmTool.Application.Links.Queries.ListCompendiumLinkTargets;
using DmTool.Application.RulePlugins;
using DmTool.Application.RulePlugins.Queries.RateEncounter;
using DmTool.Application.Tests.RulePlugins;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;
using DmTool.Testing;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Application.Tests.Compendium;

public sealed class LayeredEntryTests
{
    private const string Toad = "dnd-2024:monster:cave-toad";
    private const string BookPack = "dnd-2024-book";

    private readonly HandlerContext _context = new();
    private readonly IRuleEngine _engine = Substitute.For<IRuleEngine>();
    private readonly Campaign _campaign;
    private readonly EntryImage _bookImage = Image();
    private readonly EntryImage _srdImage = Image();

    public LayeredEntryTests()
    {
        _campaign = _context.Has(CampaignFactory.Start(_context.Has(WorldFactory.Own(_context.SignedIn)), _context.SignedIn));
        _context.Has(Plugin("1.0.0"));
        _context.Compendium.Seed(Layered(
            Toad,
            SrdLayer(
                name: Text("Free Toad"),
                tags: ["free"],
                image: _srdImage,
                prerequisites: """{"value":"int","min":10}""",
                facets: [new EntryFacet("cr", "1")],
                data: """{"cr":"1"}""",
                rolls: """[{"id":"free","type":"save","stat":"con","difficulty":13}]"""),
            Layer(
                BookPack,
                name: Text("Book Toad"),
                tags: ["book"],
                image: _bookImage,
                prerequisites: """{"value":"int","min":15}""",
                facets: [new EntryFacet("cr", "2")],
                data: """{"cr":"2"}""",
                rolls: """[{"id":"book","type":"save","stat":"con","difficulty":13}]""")));
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Theory]
    [InlineData(false, "Free Toad", "dnd-2024-srd", Srd, "free", """{"cr":"1"}""")]
    [InlineData(true, "Book Toad", BookPack, Book, "book", """{"cr":"2"}""")]
    public async Task AnEntryShowsTheLayerOfTheBestOpenSource(
        bool isOpen, string name, string pack, string source, string tag, string data)
    {
        SwitchBook(isOpen);

        var entry = (await new GetCompendiumEntriesQueryHandler(
                _context.CompendiumEntryLookup, _context.EntryReplacementCatalog, _context.SourceAccess, _context.FacetCatalog, _context.RarityCatalog)
            .Handle(new GetCompendiumEntriesQuery([Toad], "en", _context.SourceAccess.CampaignWithBooks), Token)).Single();

        Assert.Equal((name, pack, source, data), (entry.Name, entry.PackId, entry.TextSource, entry.Data));
        Assert.Equal([tag], entry.Tags);
        Assert.Equal((isOpen ? _bookImage : _srdImage).ImageId.Value, entry.ImageId);
        Assert.Equal(isOpen ? [Book, Srd] : [Srd, Book], entry.Sources.Select(shown => shown.Source));
    }

    [Theory]
    [InlineData(false, "1")]
    [InlineData(true, "2")]
    public async Task FiltersCountTheFacetsOfTheShownLayer(bool isOpen, string value)
    {
        SwitchBook(isOpen);
        await _context.ContentPacks.SaveAsync(
            new ContentPack(
                ContentPackId.From(BookPack),
                RuleSystemCatalog.DnD2024,
                "1.0.0",
                "en",
                ["en"],
                [new ContentSource(Book, SourceKind.Book, Text("Sample"), "proprietary", null)],
                "hash",
                1,
                WorldFactory.CreatedAt,
                [new FacetDefinition("monster", "cr", Text("Challenge"), [])]),
            Token);

        var filters = await new GetCompendiumFiltersQueryHandler(_context.Compendium, _context.SourceAccess, _context.FacetCatalog)
            .Handle(new GetCompendiumFiltersQuery("dnd-2024", "monster", "en", _context.SourceAccess.CampaignWithBooks), Token);

        var facet = Assert.Single(Assert.Single(filters.Facets).Values);
        Assert.Equal((value, 1), (facet.Value, facet.Count));
    }

    [Theory]
    [InlineData(false, true)]
    [InlineData(true, false)]
    public async Task PrerequisitesComeFromTheShownLayer(bool isOpen, bool met)
    {
        SwitchBook(isOpen);
        var character = ParseJson("""{"systemId":"dnd-2024","values":{"int":12},"choices":{},"entries":[]}""");

        var check = (await new CheckPrerequisitesQueryHandler(_context.CompendiumEntryLookup, _context.EntryReplacementCatalog, _context.SourceAccess)
            .Handle(new CheckPrerequisitesQuery([Toad], character, _context.SourceAccess.CampaignWithBooks), Token)).Single();

        Assert.Equal((true, met), (check.Found, check.Met));
    }

    [Theory]
    [InlineData(false, "free")]
    [InlineData(true, "book")]
    public async Task RollsComeFromTheShownLayer(bool isOpen, string roll)
    {
        SwitchBook(isOpen);
        Returns(PluginOperation.DescribeRolls, "[]");

        await new DescribeEntryRollsQueryHandler(
                _context.CompendiumEntryLookup, _context.SourceAccess, _context.Campaigns, _context.RulePluginSelection,
                _context.CharacterRuleEngine(_engine), _context.Policy)
            .Handle(new DescribeEntryRollsQuery(Toad, CampaignId: _campaign.Id), Token);

        Assert.Equal(roll, Sent().GetProperty("rolls")[0].GetProperty("id").GetString());
    }

    [Theory]
    [InlineData(false, "1")]
    [InlineData(true, "2")]
    public async Task AnEncounterIsRatedWithTheDataOfTheShownLayer(bool isOpen, string rating)
    {
        SwitchBook(isOpen);
        Returns(PluginOperation.Difficulty, """{"rating":"low","value":100,"thresholds":{"low":200,"moderate":300,"high":400}}""");

        await new RateEncounterQueryHandler(
                _context.Campaigns, _context.RulePluginSelection, _context.OpponentLoader(_engine),
                _context.CharacterRuleEngine(_engine), _context.Policy)
            .Handle(new RateEncounterQuery(_campaign.Id, [1], [new EncounterOpponent(Toad, 1)]), Token);

        Assert.Equal(rating, Sent().GetProperty("opponents")[0].GetProperty("data").GetProperty("cr").GetString());
    }

    [Theory]
    [InlineData(false, "Free Toad", "1", "dnd-2024-srd")]
    [InlineData(true, "Book Toad", "2", BookPack)]
    public async Task ACharacterIsCalculatedWithTheShownLayer(bool isOpen, string name, string rating, string pack)
    {
        SwitchBook(isOpen);
        var engine = new AskingRuleEngine();
        engine.Asks(Toad);
        var session = await _context.CharacterRuleEngine(engine)
            .OpenAsync(_campaign, Plugin("1.0.0"), Token);

        await session.InvokeAsync(
            PluginOperation.DeriveStats,
            (RulePluginSchemas.CharacterDraft, ParseJson("""{"systemId":"dnd-2024","values":{},"choices":{},"entries":[]}""")),
            RulePluginSchemas.DerivedStats,
            0,
            "en",
            Token);

        var entry = engine.LastSeen[Toad]!.Value;
        Assert.Equal((name, rating), (
            entry.GetProperty("name").GetProperty("en").GetString(), entry.GetProperty("data").GetProperty("cr").GetString()));
        Assert.Equal([ContentPackId.From(pack)], session.UsedPacks);
    }

    [Theory]
    [InlineData(false, "Free Toad")]
    [InlineData(true, "Book Toad")]
    public async Task ALinkShowsTheNameOfTheShownLayer(bool isOpen, string name)
    {
        SwitchBook(isOpen);

        var target = (await new ListCompendiumLinkTargetsQueryHandler(
                _context.Compendium, _context.SourceAccess, _context.EntryReplacementCatalog)
            .Handle(new ListCompendiumLinkTargetsQuery("dnd-2024", _context.SourceAccess.CampaignWithBooks, SourceScope.Campaign, "en"), Token)).Single();

        Assert.Equal(name, target.Name);
    }

    [Theory]
    [InlineData(false, "Open Toads|Open")]
    [InlineData(true, "Book Toads|Book")]
    public async Task ALinkHasOnlyTheFormsOfTheShownLayer(bool isOpen, string forms)
    {
        _context.Compendium.Seed(Layered(
            "dnd-2024:monster:marsh-toad",
            SrdLayer(forms: Forms(["Open Toads"], ["Open"])),
            Layer(BookPack, forms: Forms(["Book Toads"], ["Book"]))));
        SwitchBook(isOpen);

        var target = (await new ListCompendiumLinkTargetsQueryHandler(
                _context.Compendium, _context.SourceAccess, _context.EntryReplacementCatalog)
            .Handle(new ListCompendiumLinkTargetsQuery("dnd-2024", _context.SourceAccess.CampaignWithBooks, SourceScope.Campaign, "en"), Token))
            .Single(target => target.EntryId == "dnd-2024:monster:marsh-toad");

        Assert.Equal(forms, string.Join('|', target.WordForms.Concat(target.ListForms)));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task TheImageOfABookLayerIsServedOnlyWithTheBook(bool isOpen)
    {
        SwitchBook(isOpen);

        Assert.True(await IsServed(_srdImage.ImageId));
        Assert.Equal(isOpen, await IsServed(_bookImage.ImageId));
    }

    [Fact]
    public void ALockedEntryIsNamedByItsMainLayer() =>
        Assert.Equal("Book Toad", new LockedEntry(Toad, _context.Compendium.All.Single()).NameIn("en"));

    private void SwitchBook(bool isOpen)
    {
        if (isOpen)
        {
            _context.SourceAccess.UnlockedBooks.Add(Book);
        }
    }

    private async Task<bool> IsServed(ImageId id)
    {
        _context.Images.FindAsync(id, Token).Returns(new StoredImage(id, "image/png", [1], null, WorldFactory.CreatedAt));
        var handler = new GetImageQueryHandler(
            _context.Images, _context.Worlds, _context.Campaigns, _context.Characters, _context.CharacterAccess, _context.Compendium,
            _context.BookContent, _context.SourceAccess,
            _context.CurrentUser, _context.Policy);

        try
        {
            await handler.Handle(new GetImageQuery(id, _context.SourceAccess.CampaignWithBooks), Token);
            return true;
        }
        catch (ResourceNotFoundException)
        {
            return false;
        }
    }

    private void Returns(string operation, string result) =>
        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), operation, Arg.Any<JsonElement>(), Arg.Any<int>(),
                Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(ParseJson(result));

    private JsonElement Sent() =>
        Assert.Single(_engine.ReceivedCalls()).GetArguments().OfType<JsonElement>().Single();
}
