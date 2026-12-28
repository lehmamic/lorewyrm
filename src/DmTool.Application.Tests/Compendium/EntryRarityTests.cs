using System.Text.Json;
using DmTool.Application.Compendium;
using DmTool.Application.Compendium.Queries.GetCompendiumEntries;
using DmTool.Application.Compendium.Queries.SearchCompendium;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.Testing;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Compendium;

public sealed class EntryRarityTests
{
    private const string Ring = "dnd-2024:magic-item:tide-ring";
    private const string Spear = "mausritter:item:twig-spear";

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();

    public EntryRarityTests()
    {
        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(Ring, data: """{"rarity":["rare","fine"]}"""));
    }

    [Fact]
    public async Task SearchAndByIdsReturnTheRarityInTheRequestedLanguage()
    {
        _context.Has(Plugin("1.0.0", pack: PackWith("Fine", "Fein")));

        var page = await new SearchCompendiumQueryHandler(
                _context.Compendium, _context.CompendiumEntryLookup, _context.EntryReplacementCatalog, _context.SourceAccess, _context.FacetCatalog, _context.RarityCatalog, _context.EntryListOrderCatalog)
            .Handle(new SearchCompendiumQuery("dnd-2024", Locale: "de", CampaignId: _context.SourceAccess.CampaignWithBooks), Token);

        Assert.Equal(new EntryRarityResponse(2, "Fein"), Assert.Single(page.Entries).Rarity);
        Assert.Equal(new EntryRarityResponse(2, "Fein"), await RarityOf(Ring, "de"));
    }

    [Fact]
    public async Task TheNameFallsBackToEnglish()
    {
        _context.Has(Plugin("1.0.0", pack: PackWith("Fine", null)));

        Assert.Equal(new EntryRarityResponse(2, "Fine"), await RarityOf(Ring, "de"));
    }

    [Fact]
    public async Task ALockedEntryDoesNotRevealItsRarity()
    {
        _context.Has(Plugin("1.0.0", pack: PackWith("Fine", null)));
        _context.SourceAccess.UnlockedBooks.Clear();

        Assert.Null(await RarityOf(Ring));
    }

    [Fact]
    public async Task ThereIsNoRarityWithoutAPluginOrWithoutAScale()
    {
        Assert.Null(await RarityOf(Ring));

        _context.Has(Plugin("1.0.0"));

        Assert.Null(await RarityOf(Ring));
    }

    [Fact]
    public async Task ACampaignUsesTheMajorItIsPinnedTo()
    {
        var campaign = _context.Has(CampaignFactory.Start(WorldFactory.Own(_context.SignedIn), _context.SignedIn));
        _context.Has(Plugin("1.0.0", pack: PackWith("Pinned", null)));
        _context.Has(Plugin("2.0.0", pack: PackWith("Latest", null)));

        var labels = await _context.RarityCatalog.LoadAsync(
            [CompendiumEntryFactory.Entry(Ring, data: """{"rarity":"fine"}"""), CompendiumEntryFactory.Entry(Spear)],
            campaign.Id,
            "en",
            Token);
        var latest = await _context.RarityCatalog.LoadAsync(
            [CompendiumEntryFactory.Entry(Ring, data: """{"rarity":"fine"}""")], null, "en", Token);

        Assert.Equal("Pinned", NameIn(labels));
        Assert.Equal("Latest", NameIn(latest));
    }

    private string? NameIn(RarityLabels labels) =>
        labels.Of(
            CompendiumEntryFactory.Entry(Ring, data: """{"rarity":"fine"}""")
                .Read(new SourceAccess(new HashSet<BookId> { BookId.Of(RuleSystemCatalog.DnD2024, CompendiumEntryFactory.Book) })))?.Name;

    private async Task<EntryRarityResponse?> RarityOf(string id, string locale = "en") =>
        (await new GetCompendiumEntriesQueryHandler(
                _context.CompendiumEntryLookup, _context.EntryReplacementCatalog, _context.SourceAccess, _context.FacetCatalog, _context.RarityCatalog)
            .Handle(new GetCompendiumEntriesQuery([id], locale, _context.SourceAccess.CampaignWithBooks), Token)).Single().Rarity;

    private static string PackWith(string en, string? de) =>
        JsonSerializer.Serialize(new
        {
            entries = Array.Empty<object>(),
            rarity = new
            {
                key = "rarity",
                values = new Dictionary<string, object>
                {
                    ["fine"] = new { level = 2, name = de is null ? new() { ["en"] = en } : new Dictionary<string, string> { ["en"] = en, ["de"] = de } },
                    ["rare"] = new { level = 3, name = new { en = "Rare" } },
                },
            },
        });
}
