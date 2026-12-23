using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Statblocks;
using DmTool.Infrastructure.Persistence.Statblocks;
using DmTool.Testing;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoStatblockRepositoryTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly Instant Now = WorldFactory.CreatedAt;
    private static readonly CompendiumEntryId Toad = CompendiumEntryId.From("dnd-2024:monster:cave-toad");

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task StoresEveryFieldAndBothKindsOfBase()
    {
        var repository = await CreateAsync();
        var campaign = CampaignId.New();
        var guard = Statblock.Create(campaign, "Guard", """{"ac":14}""", "Loyal", StateVersions.Current, Now, Toad, "statblock:guard");
        var unique = Create(campaign, "One-Eye");
        var toad = Create(campaign, "Old Toad");
        unique.BaseOn(guard, isUsedAsBase: false);
        toad.BaseOn(Toad, isUsedAsBase: false);
        foreach (var statblock in new[] { guard, unique, toad })
        {
            await repository.AddAsync(statblock, Token);
        }

        var loaded = (await repository.FindByIdAsync(guard.Id, Token))!;

        Assert.Equal((campaign, "Guard", """{"ac":14}""", "Loyal"), (loaded.CampaignId, loaded.Name, loaded.Data, loaded.Notes));
        Assert.Equal((Toad, "statblock:guard", Now), (loaded.CopiedFromEntryId, loaded.SourceKey, loaded.CreatedAt));
        Assert.Equal(StateVersions.Current, loaded.StateVersion);
        Assert.Null(loaded.Base);
        var found = (await repository.FindByIdsAsync([unique.Id, toad.Id], Token)).ToDictionary(statblock => statblock.Id);
        Assert.Equal(guard.Id, found[unique.Id].Base!.StatblockId);
        Assert.Equal(Toad, found[toad.Id].Base!.EntryId);
    }

    [Fact]
    public async Task ListsTheLiveStatblocksOfACampaign()
    {
        var repository = await CreateAsync();
        var campaign = CampaignId.New();
        var live = Create(campaign);
        var deleted = Create(campaign);
        deleted.Delete(Now);
        foreach (var statblock in new[] { live, deleted, Create(CampaignId.New()) })
        {
            await repository.AddAsync(statblock, Token);
        }

        Assert.Equal([live.Id], (await repository.ListByCampaignAsync(campaign, Token)).Select(statblock => statblock.Id));
    }

    [Fact]
    public async Task RefusesAStaleSave()
    {
        var repository = await CreateAsync();
        var statblock = Create(CampaignId.New());
        await repository.AddAsync(statblock, Token);
        var first = (await repository.FindByIdAsync(statblock.Id, Token))!;
        var stale = (await repository.FindByIdAsync(statblock.Id, Token))!;

        first.Update("First", "{}", null, StateVersions.Current, Now);
        await repository.UpdateAsync(first, Token);
        stale.Update("Stale", "{}", null, StateVersions.Current, Now);

        await Assert.ThrowsAsync<ConcurrentChangeException>(() => repository.UpdateAsync(stale, Token));
        Assert.Equal("First", (await repository.FindByIdAsync(statblock.Id, Token))!.Name);
    }

    private static Statblock Create(CampaignId campaign, string name = "Guard") =>
        Statblock.Create(campaign, name, "{}", null, StateVersions.Current, Now);

    private async Task<MongoStatblockRepository> CreateAsync()
    {
        var database = mongo.NewDatabase();
        await new StatblockIndexes().CreateAsync(database, Token);
        return new MongoStatblockRepository(database);
    }
}
