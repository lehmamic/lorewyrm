using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Infrastructure.Persistence.Characters;
using DmTool.Testing;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoCharacterRepositoryTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly Instant Now = WorldFactory.CreatedAt;

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task StoresTheDraftAndLaterTheState()
    {
        var repository = await CreateAsync();
        var character = Start(CampaignId.New());
        await repository.AddAsync(character, Token);

        character.SaveDraft("abilities", """{"level":1}""", "Mira", Now);
        await repository.UpdateAsync(character, Token);
        var resumed = (await repository.FindByIdAsync(character.Id, Token))!;

        Assert.Equal(new WorkflowDraft("creation", "abilities", """{"level":1}""", Now), resumed.Draft);
        Assert.Equal((character.OwnerId, character.CampaignId), (resumed.OwnerId, resumed.CampaignId));
        Assert.Equal(CharacterStatus.Draft, resumed.Status);

        resumed.CompleteWorkflow(Now);
        await repository.UpdateAsync(resumed, Token);
        var completed = (await repository.FindByIdAsync(character.Id, Token))!;

        Assert.Equal("""{"level":1}""", completed.State);
        Assert.Equal("Mira", completed.Name);
        Assert.Null(completed.Draft);
    }

    [Fact]
    public async Task ListsTheLiveCharactersOfACampaign()
    {
        var repository = await CreateAsync();
        var campaign = CampaignId.New();
        var live = Start(campaign);
        var deleted = Start(campaign);
        deleted.Delete(Now);

        foreach (var character in new[] { live, deleted, Start(CampaignId.New()) })
        {
            await repository.AddAsync(character, Token);
        }

        Assert.Equal([live.Id], (await repository.ListByCampaignAsync(campaign, Token)).Select(character => character.Id));
    }

    [Fact]
    public async Task RefusesAStaleSave()
    {
        var repository = await CreateAsync();
        var character = Start(CampaignId.New());
        await repository.AddAsync(character, Token);
        var first = (await repository.FindByIdAsync(character.Id, Token))!;
        var stale = (await repository.FindByIdAsync(character.Id, Token))!;

        first.SaveDraft("background", "{}", "First", Now);
        await repository.UpdateAsync(first, Token);
        stale.SaveDraft("class", "{}", "Stale", Now);

        await Assert.ThrowsAsync<ConcurrentChangeException>(() => repository.UpdateAsync(stale, Token));
        Assert.Equal("First", (await repository.FindByIdAsync(character.Id, Token))!.Name);
    }

    private static Character Start(CampaignId campaign) =>
        Character.Start(campaign, UserId.New(), RuleSystemCatalog.DnD2024, "creation", "class", "{}", Now);

    private async Task<MongoCharacterRepository> CreateAsync()
    {
        var database = mongo.NewDatabase();
        await new CharacterIndexes().CreateAsync(database, Token);
        return new MongoCharacterRepository(database);
    }
}
