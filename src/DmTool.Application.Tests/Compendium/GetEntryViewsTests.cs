using DmTool.Application.Authorization;
using DmTool.Application.Compendium.Queries.GetEntryViews;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Users;
using DmTool.Testing;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Compendium;

public sealed class GetEntryViewsTests
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();

    [Fact]
    public async Task ReturnsTheViewPerEntryTypeAsWritten()
    {
        _context.Has(Plugin("1.0.0", pack: """{"entries":[],"entryViews":{"spell":{"facts":[]},"monster":{"scores":[]}}}"""));

        Assert.Equal(
            [new EntryViewResponse("spell", """{"facts":[]}"""), new EntryViewResponse("monster", """{"scores":[]}""")],
            await Views());
    }

    [Fact]
    public async Task ACampaignUsesTheMajorItIsPinnedTo()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.0.0", pack: PackWith("pinned")));
        _context.Has(Plugin("2.0.0", pack: PackWith("latest")));

        Assert.Equal("pinned", await TypeIn(campaign.Id));
        Assert.Equal("latest", await TypeIn(null));
    }

    [Fact]
    public async Task NamesTheEntryTypesAsThePluginVersionOfTheCampaignDoes()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.0.0", pack: NamedSpell("Charm")));
        _context.Has(Plugin("2.0.0", pack: NamedSpell("Incantation")));

        Assert.Contains("Charm", (await Read(campaignId: campaign.Id)).TypeDefinitions["spell"]);
        Assert.Contains("Incantation", (await Read()).TypeDefinitions["spell"]);
    }

    [Fact]
    public async Task APrereleaseIsIgnoredWithoutACampaign()
    {
        _context.Has(Plugin("1.0.0", pack: PackWith("released")));
        _context.Has(Plugin("1.1.0-beta.1", pack: PackWith("beta")));

        Assert.Equal("released", await TypeIn(null));
    }

    [Fact]
    public async Task AnotherSystemThanTheCampaignUsesItsLatestVersion()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.0.0", pack: PackWith("own")));
        _context.Has(PluginOf("chess", pack: PackWith("piece")));

        var view = Assert.Single(await Views("chess", campaign.Id));

        Assert.Equal("piece", view.EntryType);
    }

    [Fact]
    public async Task ThereAreNoViewsWithoutAPluginOrWhenItDeclaresNone()
    {
        Assert.Empty(await Views());

        _context.Has(Plugin("1.0.0"));

        Assert.Empty(await Views());
    }

    [Fact]
    public async Task TheThemeIsTheOneOfThePluginThatSuppliesTheViews()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.0.0", pack: ThemeWithFont("serif")));
        _context.Has(Plugin("2.0.0", pack: ThemeWithFont("mono")));

        Assert.Equal("""{"headingFont":"serif"}""", (await Read(campaignId: campaign.Id)).Theme);
        Assert.Equal("""{"headingFont":"mono"}""", (await Read()).Theme);
    }

    [Fact]
    public async Task ThereIsNoThemeWithoutAPluginOrWhenItDeclaresNone()
    {
        Assert.Null((await Read()).Theme);

        _context.Has(Plugin("1.0.0", pack: PackWith("spell")));

        Assert.Null((await Read()).Theme);
    }

    [Fact]
    public async Task ACampaignOfOthersIsRefused()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.0.0", pack: PackWith("spell")));
        _context.SignedIn = UserId.New();

        await Assert.ThrowsAsync<ResourceNotFoundException>(async () => await Views(campaignId: campaign.Id));
    }

    private Campaign OwnCampaign() =>
        _context.Has(CampaignFactory.Start(WorldFactory.Own(_context.SignedIn), _context.SignedIn));

    private async Task<string> TypeIn(CampaignId? campaignId) => Assert.Single(await Views(campaignId: campaignId)).EntryType;

    private async Task<IReadOnlyList<EntryViewResponse>> Views(string system = "dnd-2024", CampaignId? campaignId = null) =>
        (await Read(system, campaignId)).Views;

    private async Task<EntryViewsResponse> Read(string system = "dnd-2024", CampaignId? campaignId = null) =>
        await new GetEntryViewsQueryHandler(_context.Campaigns, _context.RulePluginSelection, _context.Policy)
            .Handle(new GetEntryViewsQuery(system, campaignId), Token);

    private static string ThemeWithFont(string font) =>
        """{"entries":[],"theme":{"headingFont":"FONT"}}""".Replace("FONT", font, StringComparison.Ordinal);

    private static string NamedSpell(string name) =>
        """{"entries":[],"entryTypes":[{"type":"spell","name":{"en":"NAME"},"plural":{"en":"NAMEs"}}]}"""
            .Replace("NAME", name, StringComparison.Ordinal);

    private static string PackWith(string type) =>
        """{"entries":[],"entryViews":{"TYPE":{}}}""".Replace("TYPE", type, StringComparison.Ordinal);
}
