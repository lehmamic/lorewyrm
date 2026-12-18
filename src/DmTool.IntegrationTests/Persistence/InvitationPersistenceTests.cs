using DmTool.Domain.Authorization;
using DmTool.Domain.Invitations;
using DmTool.Domain.Users;
using DmTool.Infrastructure.Persistence.Campaigns;
using DmTool.Infrastructure.Persistence.Users;
using DmTool.Infrastructure.Persistence.Worlds;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Persistence;

public sealed class InvitationPersistenceTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task FindsACampaignByTokenUserAndEmail()
    {
        var database = mongo.NewDatabase();
        await new CampaignIndexes().CreateAsync(database, Token);
        var repository = new MongoCampaignRepository(database);
        var (host, guest, now) = (UserId.New(), UserId.New(), WorldFactory.CreatedAt);
        var campaign = CampaignFactory.Start(WorldFactory.Own(host), host);
        var byUser = campaign.Invite(Invitee.ForUser(guest), CampaignRole.Player, host, now);
        campaign.Invite(Invitee.ForEmail("ada@example.com"), CampaignRole.GameMaster, host, now);
        var withdrawn = campaign.Invite(Invitee.ForName("Ben"), CampaignRole.Player, host, now);
        campaign.WithdrawInvitation(withdrawn.Id, now);
        var removed = campaign.Invite(Invitee.ForName("Cleo"), CampaignRole.GameMaster, host, now);
        var cleo = UserId.New();
        campaign.AcceptInvitation(removed.Token, cleo, null, now);
        campaign.RemoveMember(cleo, null, now);
        await repository.AddAsync(campaign, Token);

        var loaded = await repository.FindByInvitationTokenAsync(byUser.Token, Token);

        Assert.NotNull(loaded);
        Assert.Equal(campaign.Invitations.Open, loaded.Invitations.Open);
        Assert.Equal(campaign.Invitations.Withdrawn, loaded.Invitations.Withdrawn);
        Assert.Equal(campaign.RemovedMembers, loaded.RemovedMembers);
        Assert.Null(await repository.FindByInvitationTokenAsync(InvitationToken.New(), Token));
        Assert.Single(await repository.ListByInviteeAsync(guest, null, Token));
        Assert.Single(await repository.ListByInviteeAsync(UserId.New(), "ada@example.com", Token));
        Assert.Empty(await repository.ListByInviteeAsync(UserId.New(), "ben@example.com", Token));
        Assert.Empty(await repository.ListByInviteeAsync(UserId.New(), null, Token));
    }

    [Fact]
    public async Task FindsAWorldByTokenUserAndEmail()
    {
        var database = mongo.NewDatabase();
        await new WorldIndexes().CreateAsync(database, Token);
        var repository = new MongoWorldRepository(database);
        var (host, guest, now) = (UserId.New(), UserId.New(), WorldFactory.CreatedAt);
        var world = WorldFactory.Own(host);
        var accepted = world.Invite(Invitee.ForName("Cleo"), host, now);
        world.AcceptInvitation(accepted.Token, guest, null, now);
        world.RemoveContributor(guest, null, now);
        var byUser = world.Invite(Invitee.ForUser(guest), host, now);
        world.Invite(Invitee.ForEmail("ada@example.com"), host, now);
        await repository.AddAsync(world, Token);

        var loaded = await repository.FindByInvitationTokenAsync(byUser.Token, Token);

        Assert.NotNull(loaded);
        Assert.Equal(world.Invitations.Open, loaded.Invitations.Open);
        Assert.Equal(world.RemovedContributors, loaded.RemovedContributors);
        Assert.Single(await repository.ListByInviteeAsync(guest, null, Token));
        Assert.Single(await repository.ListByInviteeAsync(UserId.New(), "ada@example.com", Token));
        Assert.Empty(await repository.ListByInviteeAsync(UserId.New(), null, Token));
    }

    [Fact]
    public async Task LoadsDocumentsFromBeforeInvitations()
    {
        var database = mongo.NewDatabase();
        var owner = UserId.New();
        var world = WorldFactory.Own(owner);
        var campaign = CampaignFactory.Start(world, owner);
        await new MongoWorldRepository(database).AddAsync(world, Token);
        await new MongoCampaignRepository(database).AddAsync(campaign, Token);
        await UnsetAsync(database, WorldDocument.CollectionName, "invitations", "removedContributors");
        await UnsetAsync(database, CampaignDocument.CollectionName, "invitations", "removedMembers");

        var loadedWorld = await new MongoWorldRepository(database).FindByIdAsync(world.Id, Token);
        var loadedCampaign = await new MongoCampaignRepository(database).FindByIdAsync(campaign.Id, Token);

        Assert.Empty(loadedWorld!.Invitations.Open);
        Assert.Empty(loadedWorld.RemovedContributors);
        Assert.Empty(loadedCampaign!.Invitations.Open);
        Assert.Empty(loadedCampaign.RemovedMembers);
        Assert.Empty(await new MongoCampaignRepository(database).ListByInviteeAsync(owner, "a@example.com", Token));
    }

    [Fact]
    public async Task FindsUsersByIds()
    {
        var repository = new MongoUserRepository(mongo.NewDatabase());
        var users = new UserFaker().Generate(3);
        foreach (var user in users)
        {
            await repository.AddAsync(user, Token);
        }

        var found = await repository.FindByIdsAsync([users[0].Id, users[2].Id, UserId.New()], Token);

        Assert.Equal(new[] { users[0].Id, users[2].Id }.ToHashSet(), found.Select(user => user.Id).ToHashSet());
        Assert.Empty(await repository.FindByIdsAsync([], Token));
    }

    private static async Task UnsetAsync(IMongoDatabase database, string collection, params string[] fields)
    {
        var update = Builders<BsonDocument>.Update.Combine(fields.Select(field => Builders<BsonDocument>.Update.Unset(field)));
        var result = await database.GetCollection<BsonDocument>(collection)
            .UpdateManyAsync(FilterDefinition<BsonDocument>.Empty, update, cancellationToken: Token);
        Assert.Equal(1, result.ModifiedCount);
    }
}
