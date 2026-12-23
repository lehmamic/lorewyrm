using DmTool.Application.Appearances;
using DmTool.Application.Campaigns;
using DmTool.Application.Campaigns.Commands.CreateCampaign;
using DmTool.Application.Campaigns.Commands.UpdateCampaignBasics;
using DmTool.Application.Campaigns.Queries.ListMyCampaigns;
using DmTool.Application.RuleSystems.Queries.ListRuleSystems;
using DmTool.Application.Worlds;
using DmTool.Application.Worlds.Commands.CreateWorld;
using DmTool.Application.Worlds.Queries.ListMyWorlds;
using DmTool.Domain;
using DmTool.Domain.Appearances;
using DmTool.Domain.Campaigns;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Worlds;
using DmTool.Testing;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class InstalledRuleSystemHandlerTests
{
    private static readonly AppearanceData Appearance = new(AppearanceColor.Sky, null);

    private readonly HandlerContext _context = new();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ListsASystemWithAReleaseButNotOneWithAPrerelease()
    {
        _context.Has(PluginOf("chess"));
        _context.Has(PluginOf("go", "1.0.0-beta.1"));

        var systems = await new ListRuleSystemsQueryHandler(_context.RuleSystems).Handle(new ListRuleSystemsQuery(), Token);

        var chess = Assert.Single(systems, system => system.Id == "chess");
        Assert.Equal(("Chess", RuleSystemStatus.Active), (chess.Name, chess.Status));
        Assert.DoesNotContain(systems, system => system.Id == "go");
    }

    [Fact]
    public async Task CreatesAWorldWithAnInstalledSystem()
    {
        _context.Has(PluginOf("chess"));

        var world = await CreateWorld("chess");

        Assert.Equal(("Chess", "The Board"), (world.RuleSystem?.Name, world.SettingName));
    }

    [Fact]
    public async Task CreatesACampaignWithAnInstalledSystem()
    {
        _context.Has(PluginOf("chess", "2.0.0"));

        var campaign = await CreateCampaign("chess");

        Assert.Equal(("Chess", 2), (campaign.RuleSystem.Name, campaign.RuleSystemMajor));
    }

    [Theory]
    [InlineData("chess", "The rule system 'chess' is unknown.")]
    [InlineData("mausritter", "The rule system 'Mausritter' is not available yet.")]
    public async Task RefusesASystemThatHasOnlyAPrerelease(string system, string message)
    {
        _context.Has(PluginOf(system, "1.0.0-beta.1"));

        Assert.Equal(message, (await Assert.ThrowsAsync<DomainException>(() => CreateWorld(system))).Message);
        Assert.Equal(message, (await Assert.ThrowsAsync<DomainException>(() => CreateCampaign(system))).Message);
    }

    [Fact]
    public async Task ACampaignWithoutItsPluginStaysReadableAndEditable()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        var started = CampaignFactory.Start(world, _context.SignedIn);
        var campaign = _context.Has(CampaignFactory.With(started, started.Members, RuleSystemId.From("chess")));

        var listed = await new ListMyCampaignsQueryHandler(
                _context.Campaigns, _context.CampaignResponses, _context.CurrentUser)
            .Handle(new ListMyCampaignsQuery(), Token);
        var updated = await Update(campaign, "chess");

        var system = Assert.Single(listed).RuleSystem;
        Assert.Equal(("chess", RuleSystemStatus.Planned), (system.Name, system.Status));
        Assert.Equal("Renamed", updated.Name);
        await Assert.ThrowsAsync<DomainException>(() => Update(campaign, "go"));
    }

    [Fact]
    public async Task AWorldWithoutItsPluginStaysReadable()
    {
        var chess = new RuleSystem(RuleSystemId.From("chess"), "Chess", RuleSystemStatus.Active, []);
        _context.Has(World.CreateOfficialSetting(
            _context.SignedIn, chess, "The Board", null, DmTool.Domain.Appearances.Appearance.Default, WorldFactory.CreatedAt));

        var listed = await new ListMyWorldsQueryHandler(_context.Worlds, _context.WorldResponses, _context.CurrentUser)
            .Handle(new ListMyWorldsQuery(), Token);

        Assert.Equal("chess", Assert.Single(listed).RuleSystem?.Name);
    }

    private async Task<WorldResponse> CreateWorld(string system) =>
        await new CreateWorldCommandHandler(_context.Worlds, _context.Drafts, _context.WorldResponses)
            .Handle(
                new CreateWorldCommand(
                    new WorldDraft(WorldKind.OfficialSetting, null, system, "The Board", null, Appearance)),
                Token);

    private async Task<CampaignResponse> CreateCampaign(string system)
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));

        return await new CreateCampaignCommandHandler(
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
                    world.Id, null, CampaignKind.Campaign, "Crown", null, system, 1, new PartyData(null, []),
                    new RhythmData(RhythmKind.ByArrangement, []), Appearance),
                Token);
    }

    private async Task<CampaignResponse> Update(Campaign campaign, string system) =>
        await new UpdateCampaignBasicsCommandHandler(
                _context.Campaigns,
                _context.Worlds,
                _context.RulePluginSelection,
                _context.RuleSystems,
                _context.Policy,
                _context.CampaignResponses,
                _context.Clock)
            .Handle(
                new UpdateCampaignBasicsCommand(campaign.Id, CampaignKind.Campaign, "Renamed", null, system, 1), Token);
}
