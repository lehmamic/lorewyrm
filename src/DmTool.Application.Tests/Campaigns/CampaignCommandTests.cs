using DmTool.Application.Appearances;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Campaigns.Commands.ChangeCampaignRhythm;
using DmTool.Application.Campaigns.Commands.CreateCampaign;
using DmTool.Application.Campaigns.Commands.DeleteCampaign;
using DmTool.Application.Campaigns.Commands.RestoreCampaign;
using DmTool.Application.Campaigns.Commands.UpdateCampaignBasics;
using DmTool.Application.Campaigns.Queries.GetCampaign;
using DmTool.Application.Campaigns.Queries.ListMyCampaigns;
using DmTool.Application.Exceptions;
using DmTool.Application.Worlds;
using DmTool.Domain.Appearances;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;
using NodaTime;
using NSubstitute;

namespace DmTool.Application.Tests.Campaigns;

public sealed class CampaignCommandTests
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();

    [Fact]
    public async Task CreatesACampaignInANewWorld()
    {
        var response = await CreateHandler().Handle(
            Create(null, new WorldDraft(WorldKind.Own, "Aerthos", null, null, null, new AppearanceData(AppearanceColor.Sky, null))),
            Token);

        Assert.Equal("The Sunken Crown", response.Name);
        Assert.Equal("Aerthos", response.World.Name);
        Assert.True(response.World.ViewerCanView);
        Assert.Equal(CampaignRole.GameMaster, response.ViewerRole);
        Assert.Equal("dnd-2024", response.RuleSystem.Id);
        Assert.Equal(RhythmKind.Weekly, response.Rhythm.Kind);
        Assert.Equal(new LocalTime(19, 0), response.Rhythm.Slots.Single().Time);
        Assert.Equal(["Ada"], response.Party.PlannedPlayers);
        await _context.Worlds.Received(1).AddAsync(Arg.Any<World>(), Token);
        await _context.Campaigns.Received(1).AddAsync(Arg.Any<Campaign>(), Token);
    }

    [Fact]
    public async Task RemovesTheNewWorldWhenTheCampaignCannotBeStored()
    {
        _context.Campaigns.AddAsync(Arg.Any<Campaign>(), Arg.Any<CancellationToken>())
            .Returns(Task.FromException(new InvalidOperationException("down")));

        await Assert.ThrowsAsync<InvalidOperationException>(async () => await CreateHandler().Handle(
            Create(null, new WorldDraft(WorldKind.Own, "Aerthos", null, null, null, new AppearanceData(AppearanceColor.Sky, null))),
            Token));

        Assert.Single(_context.Worlds.ReceivedCalls(), call => call.GetMethodInfo().Name == nameof(_context.Worlds.RemoveAsync));
    }

    [Fact]
    public async Task NeedsEitherAWorldOrADraft() =>
        await Assert.ThrowsAsync<InvalidInputException>(async () => await CreateHandler().Handle(Create(null, null), Token));

    [Fact]
    public async Task CannotStartACampaignInAWorldOfSomeoneElse()
    {
        var world = _context.Has(WorldFactory.Own(UserId.New()));

        await Assert.ThrowsAsync<ResourceNotFoundException>(async () =>
            await CreateHandler().Handle(Create(world.Id, null), Token));
    }

    [Fact]
    public async Task AReaderCannotStartACampaignInTheWorld()
    {
        var world = WorldFactory.Own(UserId.New());
        var started = CampaignFactory.Start(world, world.Members.Owner);
        var campaign = CampaignFactory.With(started, started.Members.With(_context.SignedIn, CampaignRole.GameMaster));
        _context.Has(WorldFactory.InheritingFrom(world, campaign));

        await Assert.ThrowsAsync<AccessDeniedException>(async () =>
            await CreateHandler().Handle(Create(world.Id, null), Token));
        await _context.Campaigns.DidNotReceiveWithAnyArgs().AddAsync(null!, Token);
    }

    [Fact]
    public async Task PlayersMayViewButNotEditOrDelete()
    {
        var gameMaster = UserId.New();
        var world = _context.Has(WorldFactory.Own(gameMaster));
        var started = CampaignFactory.Start(world, gameMaster);
        var campaign = _context.Has(
            new Campaign(
                started.Id, started.WorldId, started.Kind, started.Name, started.Pitch, started.RuleSystemId, started.RuleSystemMajor, started.StartLevel,
                started.Party, started.Rhythm, started.Appearance, started.Members.With(_context.SignedIn, CampaignRole.Player),
                started.CreatedAt, null, null));

        var viewed = await new GetCampaignQueryHandler(_context.Campaigns, _context.Policy, _context.CampaignResponses)
            .Handle(new GetCampaignQuery(campaign.Id), Token);

        Assert.Equal(CampaignRole.Player, viewed.ViewerRole);
        Assert.False(viewed.ViewerCanEdit);
        Assert.False(viewed.World.ViewerCanView);
        await Assert.ThrowsAsync<AccessDeniedException>(async () =>
            await new UpdateCampaignBasicsCommandHandler(
                _context.Campaigns,
                _context.Worlds,
                _context.RulePluginSelection,
                _context.RuleSystems,
                _context.Policy,
                _context.CampaignResponses,
                _context.Clock)
                .Handle(new UpdateCampaignBasicsCommand(campaign.Id, CampaignKind.OneShot, "X", null, "dnd-2024", 1), Token));
        await Assert.ThrowsAsync<AccessDeniedException>(async () =>
            await new DeleteCampaignCommandHandler(_context.Campaigns, _context.Policy, _context.Clock)
                .Handle(new DeleteCampaignCommand(campaign.Id), Token));
    }

    [Fact]
    public async Task ChangesTheRhythm()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        var campaign = _context.Has(CampaignFactory.Start(world, _context.SignedIn));

        var response = await new ChangeCampaignRhythmCommandHandler(
            _context.Campaigns,
            _context.Policy,
            _context.CampaignResponses,
            _context.Clock)
            .Handle(
                new ChangeCampaignRhythmCommand(
                    campaign.Id,
                    new RhythmData(RhythmKind.Monthly, [new RhythmSlotData(IsoDayOfWeek.Saturday, new LocalTime(14, 0), [MonthWeek.Last])])),
                Token);

        Assert.Equal(RhythmKind.Monthly, response.Rhythm.Kind);
        Assert.Equal([MonthWeek.Last], response.Rhythm.Slots.Single().Weeks);
    }

    [Fact]
    public async Task DeletesAndRestoresACampaign()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        var campaign = _context.Has(CampaignFactory.Start(world, _context.SignedIn));

        await new DeleteCampaignCommandHandler(_context.Campaigns, _context.Policy, _context.Clock)
            .Handle(new DeleteCampaignCommand(campaign.Id), Token);
        Assert.True(campaign.IsDeleted);

        await Assert.ThrowsAsync<ResourceNotFoundException>(async () =>
            await new GetCampaignQueryHandler(_context.Campaigns, _context.Policy, _context.CampaignResponses)
                .Handle(new GetCampaignQuery(campaign.Id), Token));

        var restored = await new RestoreCampaignCommandHandler(
            _context.Campaigns,
            _context.Worlds,
            _context.Policy,
            _context.CampaignResponses,
            _context.Clock)
            .Handle(new RestoreCampaignCommand(campaign.Id), Token);
        Assert.Equal(campaign.Id.Value, restored.Id);
        Assert.False(campaign.IsDeleted);
    }

    [Fact]
    public async Task ListsTheCampaignsOfTheCallerWithTheirWorld()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        var second = CampaignFactory.Start(world, _context.SignedIn, "Ashes");
        var first = CampaignFactory.Start(world, _context.SignedIn, "Zephyr");
        _context.Campaigns.ListForMemberAsync(_context.SignedIn, Token).Returns([first, second]);

        var listed = await new ListMyCampaignsQueryHandler(
            _context.Campaigns,
            _context.CampaignResponses,
            _context.CurrentUser)
            .Handle(new ListMyCampaignsQuery(), Token);

        Assert.Equal(["Ashes", "Zephyr"], listed.Select(campaign => campaign.Name));
        Assert.All(listed, campaign => Assert.Equal(world.Id.Value, campaign.World.Id));
    }

    private CreateCampaignCommandHandler CreateHandler() =>
        new(
            _context.Worlds,
            _context.Campaigns,
            _context.RulePluginSelection,
            _context.RuleSystems,
            _context.Policy,
            _context.Drafts,
            _context.CoverImages,
            _context.CampaignResponses,
            _context.CurrentUser,
            _context.Clock);

    private static CreateCampaignCommand Create(WorldId? worldId, WorldDraft? draft) =>
        new(
            worldId,
            draft,
            CampaignKind.Campaign,
            "The Sunken Crown",
            "A drowned kingdom rises.",
            "dnd-2024",
            3,
            new PartyData("Lanterns", ["Ada"]),
            new RhythmData(RhythmKind.Weekly, [new RhythmSlotData(IsoDayOfWeek.Friday, new LocalTime(19, 0), [])]),
            new AppearanceData(AppearanceColor.Amber, null));
}
