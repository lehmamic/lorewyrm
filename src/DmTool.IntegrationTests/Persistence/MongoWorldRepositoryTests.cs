using DmTool.Domain.Appearances;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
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

    private async Task<(MongoWorldRepository Repository, IMongoDatabase Database)> CreateAsync()
    {
        var database = mongo.NewDatabase();
        await new WorldIndexes().CreateAsync(database, Token);
        return (new MongoWorldRepository(database), database);
    }
}
