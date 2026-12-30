using System.Text.Json;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Application.Compendium.Queries.GetCompendiumFilters;
using DmTool.Application.Compendium.Queries.GetEntryViews;
using DmTool.Application.Compendium.Queries.ListContentPacks;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Testing;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Compendium;

public sealed class EntryTypeTests
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task OrdersTheTypesAsThePluginListsThemAndTheOthersAfterThem()
    {
        var orchard = await GlassOrchard.LoadAsync();
        orchard.UnlockTheAlmanac();

        var types = await TypesOfAsync(orchard);

        Assert.Equal(["spell", "path", "frost-engine", "craft", "lantern", "rule", "weather-sign"], types.Select(type => type.Type));
        Assert.Contains("Frost engines", types[2].TypeDefinition);
        Assert.Null(types[6].TypeDefinition);
    }

    [Fact]
    public async Task OrdersAndNamesTheTypesAsThePluginVersionOfTheCampaignDoes()
    {
        var context = new HandlerContext();
        var campaign = context.Has(CampaignFactory.Start(WorldFactory.Own(context.SignedIn), context.SignedIn));
        context.Has(Plugin("1.0.0", pack: PackNaming("spell", "monster")));
        context.Has(Plugin("2.0.0", pack: PackNaming("monster")));
        context.Compendium.Seed(CompendiumEntryFactory.Layered("dnd-2024:monster:moth", CompendiumEntryFactory.SrdLayer()));
        context.Compendium.Seed(CompendiumEntryFactory.Layered("dnd-2024:spell:spark", CompendiumEntryFactory.SrdLayer()));

        async Task<IReadOnlyList<CompendiumTypeResponse>> Types(CampaignId? campaignId) =>
            (await context.FiltersHandler.Handle(new GetCompendiumFiltersQuery("dnd-2024", CampaignId: campaignId), Token)).Types;

        var pinned = await Types(campaign.Id);
        var latest = await Types(null);

        Assert.Equal(["spell", "monster"], pinned.Select(type => type.Type));
        Assert.All(pinned, type => Assert.NotNull(type.TypeDefinition));
        Assert.Equal(["monster", "spell"], latest.Select(type => type.Type));
        Assert.Null(latest[1].TypeDefinition);
    }

    [Fact]
    public async Task CountsTheEntriesOfEveryPackPerTypeAlsoOfARetiredOne()
    {
        var orchard = await GlassOrchard.LoadAsync();
        orchard.Context.CurrentUser.IsAdministrator.Returns(true);

        async Task<ContentPackResponse> Almanac() => (await new ListContentPacksQueryHandler(
                    orchard.Context.ContentPacks, orchard.Context.ContentPackRetirements, orchard.Context.Policy)
                .Handle(new ListContentPacksQuery("en"), Token))
            .Single(pack => pack.Id == "glass-orchard-almanac");

        var installed = await Almanac();
        await orchard.Context.ContentPackRetirements.RetireAsync(installed.Id, "en", Token);
        var retired = await Almanac();

        Assert.Equal(
            [("spell", 1), ("path", 1), ("craft", 1), ("weather-sign", 1)],
            retired.Types.Select(type => (type.Type, type.Count)));
        Assert.Equal(installed.EntryCount, retired.Types.Sum(type => type.Count));
    }

    [Fact]
    public async Task LeavesOutAnEntryThatANewVersionOfThePackDropped()
    {
        var orchard = await GlassOrchard.LoadAsync();
        await orchard.ImportExtrasAsync(GlassOrchard.Entry("weather-sign", "halo"), GlassOrchard.Entry("weather-sign", "haze"));
        await orchard.ImportAsync(GlassOrchard.Pack("orchard-extras", "1.1.0", [GlassOrchard.Entry("weather-sign", "halo")]));

        var counts = await orchard.Context.Compendium.CountByPackAndTypeAsync(Token);

        Assert.Equal(new EntryCount(1, 1), counts[ContentPackId.From("orchard-extras")]["weather-sign"]);
    }

    private static string PackNaming(params string[] types) => JsonSerializer.Serialize(new
    {
        entries = Array.Empty<object>(),
        entryTypes = types.Select(type => new { type, name = new { en = type }, plural = new { en = type } }),
    });

    private static async Task<IReadOnlyList<CompendiumTypeResponse>> TypesOfAsync(GlassOrchard orchard) =>
        (await orchard.Context.FiltersHandler.Handle(new GetCompendiumFiltersQuery(GlassOrchard.System.Value, null, "en"), Token))
        .Types;
}
