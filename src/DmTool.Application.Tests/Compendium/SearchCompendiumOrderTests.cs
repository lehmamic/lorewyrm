using DmTool.Application.Compendium.Queries.SearchCompendium;
using DmTool.Domain.Campaigns;
using DmTool.Testing;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Compendium;

public sealed class SearchCompendiumOrderTests
{
    private const string Anvil = "dnd-2024:item:anvil";
    private const string Bellows = "dnd-2024:item:bellows";
    private const string Chisel = "dnd-2024:item:chisel";

    private const string Ordered =
        """{"entries":[],"entryViews":{"item":{"groups":[{"id":"light","label":{"en":"Light"},"tags":["light"]}],"sort":["weight"]}}}""";

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();

    public SearchCompendiumOrderTests()
    {
        Seed(Anvil, """{"weight":90}""");
        Seed(Bellows, """{"weight":8}""", "light");
        Seed(Chisel, """{"weight":1}""", "light");
    }

    [Fact]
    public async Task AListOfAnOrderedTypeFollowsTheGroupsAndTheSortAcrossPages()
    {
        _context.Has(Plugin("1.0.0", pack: Ordered));

        Assert.Equal([Chisel, Bellows], await SearchAsync(["item"], limit: 2));
        Assert.Equal([Anvil], await SearchAsync(["item"], offset: 2, limit: 2));
    }

    [Fact]
    public async Task WithoutTypesOrAPluginTheListIsAlphabetical()
    {
        Assert.Equal([Anvil, Bellows, Chisel], await SearchAsync(["item"]));

        _context.Has(Plugin("1.0.0", pack: Ordered));

        Assert.Equal([Anvil, Bellows, Chisel], await SearchAsync([]));
    }

    [Fact]
    public async Task ACampaignOrdersByThePluginMajorItIsPinnedTo()
    {
        var campaign = _context.Has(CampaignFactory.Start(WorldFactory.Own(_context.SignedIn), _context.SignedIn));
        _context.Has(Plugin("1.0.0", pack: Ordered));
        _context.Has(Plugin("2.0.0", pack: """{"entries":[]}"""));

        Assert.Equal([Chisel, Bellows, Anvil], await SearchAsync(["item"], campaignId: campaign.Id));
        Assert.Equal([Anvil, Bellows, Chisel], await SearchAsync(["item"]));
    }

    private void Seed(string id, string data, params string[] tags) =>
        _context.Compendium.Seed(CompendiumEntryFactory.Layered(id, CompendiumEntryFactory.SrdLayer(data: data, tags: tags)));

    private async Task<IReadOnlyList<string>> SearchAsync(
        IReadOnlyList<string> types, int offset = 0, int limit = 10, CampaignId? campaignId = null) =>
        (await new SearchCompendiumQueryHandler(
                _context.Compendium,
                _context.CompendiumEntryLookup,
                _context.EntryReplacementCatalog,
                _context.SourceAccess,
                _context.FacetCatalog,
                _context.RarityCatalog,
                _context.EntryListOrderCatalog)
            .Handle(
                new SearchCompendiumQuery("dnd-2024", types, Offset: offset, Limit: limit, CampaignId: campaignId), Token))
            .Entries.Select(entry => entry.Id).ToArray();
}
