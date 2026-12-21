using DmTool.Domain.Appearances;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Images;
using DmTool.Domain.Invitations;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Infrastructure.Persistence.Campaigns;
using DmTool.Infrastructure.Persistence.Worlds;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoWorldRepositoryTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task StoresAndLoadsAWorld()
    {
        var (repository, database) = await CreateAsync();
        var owner = UserId.New();
        var world = WorldFactory.Eberron(owner);
        world.ChangeAppearance(new Appearance(AppearanceColor.Teal, ImageId.New()), WorldFactory.CreatedAt);

        await repository.AddAsync(world, Token);
        var loaded = await repository.FindByIdAsync(world.Id, Token);

        Assert.NotNull(loaded);
        Assert.Equal(world.Name, loaded.Name);
        Assert.Equal(world.Setting, loaded.Setting);
        Assert.Equal(world.Appearance, loaded.Appearance);
        Assert.Equal(owner, loaded.Members.Owner);

        var raw = await database.GetCollection<BsonDocument>(WorldDocument.CollectionName)
            .Find(FilterDefinition<BsonDocument>.Empty).SingleAsync(Token);
        Assert.Equal("OfficialSetting", raw["kind"].AsString);
        Assert.Equal("Teal", raw["appearance"]["color"].AsString);
    }

    [Fact]
    public async Task ListsOnlyLiveWorldsOfAMember()
    {
        var (repository, _) = await CreateAsync();
        var member = UserId.New();
        var mine = WorldFactory.Own(member, "Mine");
        var deleted = WorldFactory.Own(member, "Deleted");
        deleted.Delete(0, WorldFactory.CreatedAt);
        var other = WorldFactory.Own(UserId.New(), "Other");

        foreach (var world in new[] { mine, deleted, other })
        {
            await repository.AddAsync(world, Token);
        }

        var listed = await repository.ListForMemberAsync(member, Token);

        Assert.Equal([mine.Id], listed.Select(world => world.Id));
    }

    [Fact]
    public async Task FindsAnOfficialSettingIgnoringCase()
    {
        var (repository, _) = await CreateAsync();
        var owner = UserId.New();
        var eberron = WorldFactory.Eberron(owner);
        await repository.AddAsync(eberron, Token);

        var found = await repository.FindOfficialSettingAsync(owner, RuleSystemCatalog.DnD2024, "EBERRON", Token);
        var foreign = await repository.FindOfficialSettingAsync(UserId.New(), RuleSystemCatalog.DnD2024, "Eberron", Token);

        Assert.Equal(eberron.Id, found?.Id);
        Assert.Null(foreign);
    }

    [Fact]
    public async Task UpdatesAndRemovesAWorld()
    {
        var (repository, _) = await CreateAsync();
        var world = WorldFactory.Own(UserId.New());
        await repository.AddAsync(world, Token);

        world.Update("Renamed", "New", null, WorldFactory.CreatedAt.Plus(Duration.FromMinutes(1)));
        await repository.UpdateAsync(world, Token);
        Assert.Equal("Renamed", (await repository.FindByIdAsync(world.Id, Token))?.Name);

        await repository.RemoveAsync(world.Id, Token);
        Assert.Null(await repository.FindByIdAsync(world.Id, Token));
    }

    [Fact]
    public async Task EveryReadBringsTheMembersOfTheLiveCampaigns()
    {
        var (repository, database) = await CreateAsync();
        var (owner, player, former) = (UserId.New(), UserId.New(), UserId.New());
        var world = WorldFactory.Eberron(owner);
        world.ChangeAppearance(new Appearance(AppearanceColor.Teal, ImageId.New()), WorldFactory.CreatedAt);
        var invitee = UserId.New();
        var invitation = world.Invite(Invitee.ForUser(invitee), owner, WorldFactory.CreatedAt);
        await repository.AddAsync(world, Token);
        var other = WorldFactory.Own(UserId.New(), "Other");
        await repository.AddAsync(other, Token);
        var first = await StartAsync(database, world, owner, player);
        var second = await StartAsync(database, world, owner, player);
        await StartAsync(database, world, owner, former, isDeleted: true);

        World?[] loaded =
        [
            await repository.FindByIdAsync(world.Id, Token),
            (await repository.FindByIdsAsync([world.Id, other.Id], Token)).Single(found => found.Id == world.Id),
            Assert.Single(await repository.ListForMemberAsync(player, Token)),
            await repository.FindOfficialSettingAsync(owner, RuleSystemCatalog.DnD2024, "Eberron", Token),
            Assert.Single(await repository.ListByCoverImageAsync(world.Appearance.CoverImageId!.Value, Token)),
            await repository.FindByInvitationTokenAsync(invitation.Token, Token),
            Assert.Single(await repository.ListByInviteeAsync(invitee, null, Token)),
        ];

        Assert.All(loaded, found =>
        {
            Assert.Equal([player], found!.Members.InheritedMembers);
            Assert.Equal(WorldRole.Reader, found.Members.RoleOf(player));
            Assert.Equal(new[] { first.Id, second.Id }.ToHashSet(), found.Members.CampaignsOf(player));
        });
        Assert.Empty(await repository.ListForMemberAsync(former, Token));
        Assert.Empty((await repository.FindByIdAsync(other.Id, Token))!.Members.InheritedMembers);
    }

    [Fact]
    public async Task StoresDirectReadersButNeverInheritedMembers()
    {
        var (repository, database) = await CreateAsync();
        var (owner, player, reader) = (UserId.New(), UserId.New(), UserId.New());
        var world = WorldFactory.Own(owner);
        await repository.AddAsync(world, Token);
        await StartAsync(database, world, owner, player, reader);
        var loaded = (await repository.FindByIdAsync(world.Id, Token))!;

        loaded.ChangeMemberRole(reader, WorldRole.Reader, null, WorldFactory.CreatedAt);
        await repository.UpdateAsync(loaded, Token);
        await database.GetCollection<BsonDocument>(CampaignDocument.CollectionName)
            .DeleteManyAsync(FilterDefinition<BsonDocument>.Empty, Token);

        var stored = (await repository.FindByIdAsync(world.Id, Token))!;
        Assert.Equal([reader], stored.Members.Readers);
        Assert.False(stored.Members.IsMember(player));
        Assert.Single(await repository.ListForMemberAsync(reader, Token));

        stored.RemoveContributor(reader, null, WorldFactory.CreatedAt);
        await repository.UpdateAsync(stored, Token);
        Assert.Equal(WorldRole.Reader, Assert.Single((await repository.FindByIdAsync(world.Id, Token))!.RemovedContributors).Role);
    }

    [Fact]
    public async Task ExistingDocumentsNeedNoMigration()
    {
        var (repository, database) = await CreateAsync();
        var (owner, player, contributor, removed) = (UserId.New(), UserId.New(), UserId.New(), UserId.New());
        var world = WorldFactory.Own(owner);
        foreach (var user in new[] { contributor, removed })
        {
            var joining = world.Invite(Invitee.ForUser(user), owner, WorldFactory.CreatedAt);
            world.AcceptInvitation(joining.Token, user, null, WorldFactory.CreatedAt);
        }

        world.RemoveContributor(removed, null, WorldFactory.CreatedAt);
        await repository.AddAsync(world, Token);
        await StartAsync(database, world, owner, player, contributor);
        await StartAsync(database, world, owner, player, contributor);
        await database.GetCollection<BsonDocument>(WorldDocument.CollectionName).UpdateManyAsync(
            FilterDefinition<BsonDocument>.Empty,
            Builders<BsonDocument>.Update.Unset("readers").Unset("removedContributors.0.role"),
            cancellationToken: Token);

        var loaded = (await repository.FindByIdAsync(world.Id, Token))!;

        Assert.Equal(new[] { owner, contributor }.ToHashSet(), loaded.Members.DirectMembers.ToHashSet());
        Assert.Equal(WorldRole.Contributor, loaded.Members.RoleOf(contributor));
        Assert.Equal([player], loaded.Members.InheritedMembers);
        Assert.Equal(WorldRole.Contributor, Assert.Single(loaded.RemovedContributors).Role);
        Assert.Single(await repository.ListForMemberAsync(player, Token));
        Assert.Single(await repository.ListForMemberAsync(contributor, Token));
    }

    private static Task<Campaign> StartAsync(IMongoDatabase database, World world, UserId owner, params UserId[] players) =>
        StartAsync(database, world, owner, players, isDeleted: false);

    private static Task<Campaign> StartAsync(
        IMongoDatabase database, World world, UserId owner, UserId player, bool isDeleted) =>
        StartAsync(database, world, owner, [player], isDeleted);

    private static async Task<Campaign> StartAsync(
        IMongoDatabase database, World world, UserId owner, UserId[] players, bool isDeleted)
    {
        var started = CampaignFactory.Start(world, owner);
        var campaign = CampaignFactory.With(
            started, players.Aggregate(started.Members, (members, player) => members.With(player, CampaignRole.Player)));
        if (isDeleted)
        {
            campaign.Delete(WorldFactory.CreatedAt);
        }

        await new MongoCampaignRepository(database).AddAsync(campaign, Token);
        return campaign;
    }

    private async Task<(MongoWorldRepository Repository, IMongoDatabase Database)> CreateAsync()
    {
        var database = mongo.NewDatabase();
        await new WorldIndexes().CreateAsync(database, Token);
        return (new MongoWorldRepository(database), database);
    }
}
