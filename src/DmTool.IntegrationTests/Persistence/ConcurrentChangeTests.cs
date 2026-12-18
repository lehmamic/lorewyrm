using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Invitations;
using DmTool.Domain.Users;
using DmTool.Infrastructure.Persistence.Campaigns;
using DmTool.Infrastructure.Persistence.Worlds;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class ConcurrentChangeTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly UserId Host = UserId.New();
    private static readonly UserId Guest = UserId.New();
    private static readonly Instant Now = WorldFactory.CreatedAt;

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task AStaleCampaignDoesNotBringARemovedMemberBack()
    {
        var repository = new MongoCampaignRepository(mongo.NewDatabase());
        var campaign = CampaignFactory.Start(WorldFactory.Own(Host), Host);
        var invitation = campaign.Invite(Invitee.ForUser(Guest), CampaignRole.Player, Host, Now);
        campaign.AcceptInvitation(invitation.Token, Guest, null, Now);
        await repository.AddAsync(campaign, Token);
        var first = (await repository.FindByIdAsync(campaign.Id, Token))!;
        var stale = (await repository.FindByIdAsync(campaign.Id, Token))!;

        first.RemoveMember(Guest, null, Now);
        await repository.UpdateAsync(first, Token);
        stale.ChangeParty(Party.Create("Lanterns", []), Now);

        await Assert.ThrowsAsync<ConcurrentChangeException>(() => repository.UpdateAsync(stale, Token));
        Assert.False((await repository.FindByIdAsync(campaign.Id, Token))!.Members.IsMember(Guest));
    }

    [Fact]
    public async Task AStaleWorldDoesNotBringARemovedContributorBack()
    {
        var repository = new MongoWorldRepository(mongo.NewDatabase());
        var world = WorldFactory.Own(Host);
        var invitation = world.Invite(Invitee.ForUser(Guest), Host, Now);
        world.AcceptInvitation(invitation.Token, Guest, null, Now);
        await repository.AddAsync(world, Token);
        var first = (await repository.FindByIdAsync(world.Id, Token))!;
        var stale = (await repository.FindByIdAsync(world.Id, Token))!;

        first.RemoveContributor(Guest, null, Now);
        await repository.UpdateAsync(first, Token);
        stale.Update("Renamed", null, null, Now);

        await Assert.ThrowsAsync<ConcurrentChangeException>(() => repository.UpdateAsync(stale, Token));
        Assert.False((await repository.FindByIdAsync(world.Id, Token))!.Members.IsMember(Guest));
    }

    [Fact]
    public async Task SavesDocumentsWithoutAVersionAndTwiceInARow()
    {
        var database = mongo.NewDatabase();
        var (worlds, campaigns) = (new MongoWorldRepository(database), new MongoCampaignRepository(database));
        var newWorld = WorldFactory.Own(Host);
        var newCampaign = CampaignFactory.Start(newWorld, Host);
        await worlds.AddAsync(newWorld, Token);
        await campaigns.AddAsync(newCampaign, Token);
        await UnsetVersionAsync(database, WorldDocument.CollectionName);
        await UnsetVersionAsync(database, CampaignDocument.CollectionName);
        var world = (await worlds.FindByIdAsync(newWorld.Id, Token))!;
        var campaign = (await campaigns.FindByIdAsync(newCampaign.Id, Token))!;

        world.Update("First", null, null, Now);
        await worlds.UpdateAsync(world, Token);
        world.Update("Second", null, null, Now);
        await worlds.UpdateAsync(world, Token);
        campaign.ChangeParty(Party.Create("First", []), Now);
        await campaigns.UpdateAsync(campaign, Token);
        campaign.ChangeParty(Party.Create("Second", []), Now);
        await campaigns.UpdateAsync(campaign, Token);

        Assert.Equal("Second", (await worlds.FindByIdAsync(world.Id, Token))!.Name);
        Assert.Equal("Second", (await campaigns.FindByIdAsync(campaign.Id, Token))!.Party.Name);
    }

    private static Task UnsetVersionAsync(IMongoDatabase database, string collection) =>
        database.GetCollection<BsonDocument>(collection).UpdateManyAsync(
            FilterDefinition<BsonDocument>.Empty,
            Builders<BsonDocument>.Update.Unset("version"),
            cancellationToken: Token);
}
