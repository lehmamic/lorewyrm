using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Users;
using DmTool.Infrastructure.Persistence.Campaigns;
using DmTool.Testing;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoCampaignRepositoryTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task StoresAndLoadsACampaignWithPartyAndRhythm()
    {
        var repository = await CreateAsync();
        var gameMaster = UserId.New();
        var campaign = CampaignFactory.Start(WorldFactory.Own(gameMaster), gameMaster);
        campaign.ChangeParty(Party.Create("Lanterns", ["Ada", "Ben"]), WorldFactory.CreatedAt);
        campaign.ChangeRhythm(
            Rhythm.Create(RhythmKind.Monthly, [new RhythmSlot(IsoDayOfWeek.Friday, new LocalTime(19, 30), [MonthWeek.First, MonthWeek.Last])]),
            WorldFactory.CreatedAt);

        await repository.AddAsync(campaign, Token);
        var loaded = await repository.FindByIdAsync(campaign.Id, Token);

        Assert.NotNull(loaded);
        Assert.Equal("Lanterns", loaded.Party.Name);
        Assert.Equal(["Ada", "Ben"], loaded.Party.PlannedPlayers);
        Assert.Equal(RhythmKind.Monthly, loaded.Rhythm.Kind);
        Assert.Equal(new LocalTime(19, 30), loaded.Rhythm.Slots.Single().Time);
        Assert.Equal([MonthWeek.First, MonthWeek.Last], loaded.Rhythm.Slots.Single().Weeks);
        Assert.Equal(CampaignRole.GameMaster, loaded.Members.RoleOf(gameMaster));
    }

    [Fact]
    public async Task KeepsTheOrderOfTheBooks()
    {
        var repository = await CreateAsync();
        var user = UserId.New();
        var campaign = CampaignFactory.Start(WorldFactory.Own(user), user);
        await repository.AddAsync(campaign, Token);
        Assert.Empty((await repository.FindByIdAsync(campaign.Id, Token))!.BookOrder);
        BookId[] order = [BookId.From("dnd-2024:second"), BookId.From("dnd-2024:first")];

        campaign.OrderBooks(order, WorldFactory.CreatedAt);
        await repository.UpdateAsync(campaign, Token);

        Assert.Equal(order, (await repository.FindByIdAsync(campaign.Id, Token))!.BookOrder);
    }

    [Fact]
    public async Task ListsLiveCampaignsOfAMemberAndCountsByWorld()
    {
        var repository = await CreateAsync();
        var member = UserId.New();
        var world = WorldFactory.Own(member);
        var live = CampaignFactory.Start(world, member, "Live");
        var deleted = CampaignFactory.Start(world, member, "Deleted");
        deleted.Delete(WorldFactory.CreatedAt);
        var foreign = CampaignFactory.Start(WorldFactory.Own(UserId.New()), UserId.New(), "Foreign");

        foreach (var campaign in new[] { live, deleted, foreign })
        {
            await repository.AddAsync(campaign, Token);
        }

        Assert.Equal([live.Id], (await repository.ListForMemberAsync(member, Token)).Select(campaign => campaign.Id));
        Assert.Equal([live.Id], (await repository.ListByWorldAsync(world.Id, Token)).Select(campaign => campaign.Id));
        Assert.Equal(1, await repository.CountByWorldAsync(world.Id, Token));
    }

    private async Task<MongoCampaignRepository> CreateAsync()
    {
        var database = mongo.NewDatabase();
        await new CampaignIndexes().CreateAsync(database, Token);
        return new MongoCampaignRepository(database);
    }
}
