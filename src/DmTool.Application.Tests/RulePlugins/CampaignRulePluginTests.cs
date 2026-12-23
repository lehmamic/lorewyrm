using DmTool.Application.Authorization;
using DmTool.Application.Campaigns.Commands.CreateCampaign;
using DmTool.Application.Campaigns;
using DmTool.Application.Appearances;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins.Commands.ConfirmRuleSystemUpgrade;
using DmTool.Application.RulePlugins.Queries.GetCampaignRulePlugin;
using DmTool.Application.RulePlugins.Queries.ListRulePlugins;
using DmTool.Application.Worlds;
using DmTool.Domain.Appearances;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class CampaignRulePluginTests
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();

    [Fact]
    public async Task ResolvesTheHighestVersionWithinThePinnedMajor()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.0.0"));
        _context.Has(Plugin("1.3.0"));
        _context.Has(Plugin("1.2.5"));

        var resolved = await GetRulePlugin(campaign);

        Assert.Equal("1.3.0", resolved.Plugin!.Version);
        Assert.Null(resolved.PendingUpgrade);
    }

    [Fact]
    public async Task ReportsAHigherMajorAsPendingUpgradeWithoutApplyingIt()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.1.0"));
        _context.Has(Plugin("2.0.0"));

        var resolved = await GetRulePlugin(campaign);

        Assert.Equal("1.1.0", resolved.Plugin!.Version);
        Assert.Equal("1.1.0", resolved.PendingUpgrade!.FromVersion);
        Assert.Equal("2.0.0", resolved.PendingUpgrade.ToVersion);
        Assert.Equal(1, resolved.RuleSystemMajor);
    }

    [Fact]
    public async Task AClientGetsTheHighestVersionItCanRun()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.0.0", api: "1.0"));
        _context.Has(Plugin("1.1.0", api: "1.4"));
        _context.Has(Plugin("2.0.0", api: "1.4"));

        var resolved = await GetRulePlugin(campaign, Client("1.3"));

        Assert.Equal("1.0.0", resolved.Plugin!.Version);
        Assert.False(resolved.NeedsClientUpdate);
        Assert.Equal("1.1.0", resolved.PendingUpgrade!.FromVersion);
    }

    [Fact]
    public async Task AClientThatCanRunNoVersionNeedsAnUpdate()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.1.0", api: "1.4"));

        var resolved = await GetRulePlugin(campaign, Client("1.3"));

        Assert.Null(resolved.Plugin);
        Assert.True(resolved.NeedsClientUpdate);
    }

    [Fact]
    public async Task HasNoPluginWhenNothingIsInstalled()
    {
        var resolved = await GetRulePlugin(OwnCampaign(), Client("1.3"));

        Assert.False(resolved.NeedsClientUpdate);
        Assert.Null(resolved.Plugin);
        Assert.Null(resolved.PendingUpgrade);
    }

    [Fact]
    public async Task StrangersCannotSeeThePluginOfACampaign()
    {
        var campaign = OwnCampaign();
        _context.SignedIn = UserId.New();

        await Assert.ThrowsAsync<ResourceNotFoundException>(async () => await GetRulePlugin(campaign));
    }

    [Fact]
    public async Task TheGameMasterConfirmsAMajorUpgrade()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.1.0"));
        _context.Has(Plugin("2.1.0"));

        var response = await ConfirmHandler().Handle(new ConfirmRuleSystemUpgradeCommand(campaign.Id), Token);

        Assert.Equal(2, response.RuleSystemMajor);
        Assert.Equal("2.1.0", (await GetRulePlugin(campaign)).Plugin!.Version);
        await _context.Campaigns.Received(1).UpdateAsync(campaign, Token);
    }

    [Fact]
    public async Task APlayerCannotConfirmAnUpgrade()
    {
        var gameMaster = UserId.New();
        var world = _context.Has(WorldFactory.Own(gameMaster));
        var started = CampaignFactory.Start(world, gameMaster);
        var campaign = _context.Has(new Campaign(
            started.Id, started.WorldId, started.Kind, started.Name, started.Pitch, started.RuleSystemId, started.RuleSystemMajor,
            started.StartLevel, started.Party, started.Rhythm, started.Appearance,
            started.Members.With(_context.SignedIn, CampaignRole.Player), started.CreatedAt, null, null));
        _context.Has(Plugin("2.0.0"));

        await Assert.ThrowsAsync<AccessDeniedException>(async () =>
            await ConfirmHandler().Handle(new ConfirmRuleSystemUpgradeCommand(campaign.Id), Token));
    }

    [Fact]
    public async Task CannotConfirmWithoutAnInstalledHigherMajor()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.4.0"));

        await Assert.ThrowsAsync<ConflictException>(async () =>
            await ConfirmHandler().Handle(new ConfirmRuleSystemUpgradeCommand(campaign.Id), Token));
    }

    [Theory]
    [InlineData(new string[0], 1)]
    [InlineData(new[] { "0.1.0" }, 1)]
    [InlineData(new[] { "1.0.0", "2.0.0" }, 2)]
    public async Task ANewCampaignPinsTheLatestInstalledMajor(string[] versions, int major)
    {
        foreach (var version in versions)
        {
            _context.Has(Plugin(version));
        }

        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        var response = await new CreateCampaignCommandHandler(
                _context.Worlds,
                _context.Campaigns,
                _context.RulePluginSelection,
                _context.RuleSystems,
                _context.Policy,
                _context.Drafts,
                _context.CoverImages,
                _context.CampaignResponses,
                _context.CurrentUser,
                _context.Clock)
            .Handle(
                new CreateCampaignCommand(
                    world.Id, null, CampaignKind.Campaign, "Crown", null, "dnd-2024", 1, new PartyData(null, []),
                    new RhythmData(RhythmKind.ByArrangement, []), new AppearanceData(AppearanceColor.Sky, null)),
                Token);

        Assert.Equal(major, response.RuleSystemMajor);
    }

    [Fact]
    public async Task ListsAllInstalledPluginsInVersionOrder()
    {
        _context.Has(Plugin("1.10.0"));
        _context.Has(Plugin("1.2.0"));

        var listed = await new ListRulePluginsQueryHandler(_context.RulePlugins).Handle(new ListRulePluginsQuery(), Token);

        Assert.Equal(["1.2.0", "1.10.0"], listed.Select(plugin => plugin.Version));
    }

    private Campaign OwnCampaign()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        return _context.Has(CampaignFactory.Start(world, _context.SignedIn));
    }

    private async Task<Application.RulePlugins.CampaignRulePluginResponse> GetRulePlugin(
        Campaign campaign, PluginCompatibility? client = null) =>
        await new GetCampaignRulePluginQueryHandler(_context.Campaigns, _context.RulePluginSelection, _context.Policy)
            .Handle(new GetCampaignRulePluginQuery(campaign.Id, client), Token);

    private static PluginCompatibility Client(string api) => new([ApiVersion.From(api)]);

    private ConfirmRuleSystemUpgradeCommandHandler ConfirmHandler() =>
        new(_context.Campaigns, _context.RulePluginSelection, _context.MigrationRuns, _context.Policy, _context.CampaignResponses, _context.Clock);
}
