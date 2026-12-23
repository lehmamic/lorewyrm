using DmTool.Application.Appearances;
using DmTool.Application.Authorization;
using DmTool.Application.Worlds;
using DmTool.Application.Worlds.Commands.CreateWorld;
using DmTool.Application.Worlds.Commands.DeleteWorld;
using DmTool.Application.Worlds.Commands.RestoreWorld;
using DmTool.Application.Worlds.Commands.UpdateWorld;
using DmTool.Application.Worlds.Queries.GetWorld;
using DmTool.Domain;
using DmTool.Domain.Appearances;
using DmTool.Domain.Authorization;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;
using NSubstitute;

namespace DmTool.Application.Tests.Worlds;

public sealed class WorldCommandTests
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();

    [Fact]
    public async Task CreatesAnOwnWorldForTheCaller()
    {
        var response = await new CreateWorldCommandHandler(_context.Worlds, _context.Drafts, _context.WorldResponses).Handle(
            new CreateWorldCommand(new WorldDraft(WorldKind.Own, "Aerthos", null, null, null, new AppearanceData(AppearanceColor.Teal, null))),
            Token);

        Assert.Equal("Aerthos", response.Name);
        Assert.Equal(WorldRole.Owner, response.ViewerRole);
        Assert.True(response.ViewerCanDelete);
        Assert.Equal(AppearanceColor.Teal, response.Appearance.Color);
        await _context.Worlds.Received(1).AddAsync(Arg.Is<World>(world => world.Members.Owner == _context.SignedIn), Token);
    }

    [Fact]
    public async Task ReusesAnExistingOfficialSetting()
    {
        var existing = WorldFactory.Eberron(_context.SignedIn);
        _context.Worlds.FindOfficialSettingAsync(_context.SignedIn, RuleSystemCatalog.DnD2024, "eberron", Token).Returns(existing);

        var response = await new CreateWorldCommandHandler(_context.Worlds, _context.Drafts, _context.WorldResponses).Handle(
            new CreateWorldCommand(
                new WorldDraft(WorldKind.OfficialSetting, null, "dnd-2024", "eberron", null, new AppearanceData(AppearanceColor.Red, null))),
            Token);

        Assert.Equal(existing.Id.Value, response.Id);
        Assert.Equal("dnd-2024", response.RuleSystem?.Id);
        Assert.Equal("Eberron", response.SettingName);
        await _context.Worlds.DidNotReceiveWithAnyArgs().AddAsync(null!, Token);
    }

    [Fact]
    public async Task RejectsACoverImageOfSomeoneElse()
    {
        var imageId = Guid.CreateVersion7();
        var stored = new Abstractions.Images.StoredImage(
            DmTool.Domain.Images.ImageId.From(imageId), "image/png", [1], UserId.New(), WorldFactory.CreatedAt);
        _context.Images.FindAsync(stored.Id, Arg.Any<CancellationToken>()).Returns(stored);

        await Assert.ThrowsAsync<ResourceNotFoundException>(async () =>
            await new CreateWorldCommandHandler(_context.Worlds, _context.Drafts, _context.WorldResponses).Handle(
                new CreateWorldCommand(
                    new WorldDraft(WorldKind.Own, "Aerthos", null, null, null, new AppearanceData(AppearanceColor.Teal, imageId))),
                Token));
    }

    [Fact]
    public async Task HidesWorldsFromNonMembers()
    {
        var world = _context.Has(WorldFactory.Own(UserId.New()));

        await Assert.ThrowsAsync<ResourceNotFoundException>(async () =>
            await new GetWorldQueryHandler(_context.Worlds, _context.Policy, _context.WorldResponses).Handle(new GetWorldQuery(world.Id), Token));
    }

    [Fact]
    public async Task ContributorsMayEditButNotDelete()
    {
        var owner = UserId.New();
        var world = WorldFactory.Own(owner);
        var shared = _context.Has(
            new World(
                world.Id, world.Name, world.Kind, world.Setting, world.Description, world.SettingNotes, world.Appearance,
                world.Members.With(_context.SignedIn, WorldRole.Contributor), world.CreatedAt, null, null));

        var updated = await new UpdateWorldCommandHandler(
            _context.Worlds,
            _context.Policy,
            _context.WorldResponses,
            _context.Clock)
            .Handle(new UpdateWorldCommand(shared.Id, "Renamed", null, null), Token);

        Assert.Equal("Renamed", updated.Name);
        Assert.False(updated.ViewerCanDelete);
        await Assert.ThrowsAsync<AccessDeniedException>(async () =>
            await DeleteHandler().Handle(new DeleteWorldCommand(shared.Id), Token));
    }

    [Fact]
    public async Task DoesNotDeleteAWorldWithCampaigns()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        _context.Campaigns.CountByWorldAsync(world.Id, Token).Returns(1);

        await Assert.ThrowsAsync<DomainException>(async () => await DeleteHandler().Handle(new DeleteWorldCommand(world.Id), Token));
    }

    [Fact]
    public async Task DeletesAndRestoresAWorld()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));

        await DeleteHandler().Handle(new DeleteWorldCommand(world.Id), Token);
        Assert.True(world.IsDeleted);

        await Assert.ThrowsAsync<ResourceNotFoundException>(async () =>
            await new GetWorldQueryHandler(_context.Worlds, _context.Policy, _context.WorldResponses).Handle(new GetWorldQuery(world.Id), Token));

        await new RestoreWorldCommandHandler(_context.Worlds, _context.Policy, _context.WorldResponses, _context.Clock)
            .Handle(new RestoreWorldCommand(world.Id), Token);
        Assert.False(world.IsDeleted);
        await _context.Worlds.Received(2).UpdateAsync(world, Token);
    }

    private DeleteWorldCommandHandler DeleteHandler() =>
        new(_context.Worlds, _context.Campaigns, _context.Policy, _context.Clock);
}
