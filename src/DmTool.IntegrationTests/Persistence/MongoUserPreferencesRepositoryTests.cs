using DmTool.Domain.Users;
using DmTool.Infrastructure.Persistence.Users;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoUserPreferencesRepositoryTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly Instant Now = Instant.FromUtc(2026, 12, 15, 10, 0);

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task CreatesAndReplacesThePreferencesOfAUser()
    {
        var repository = new MongoUserPreferencesRepository(mongo.NewDatabase());
        var id = UserId.New();

        Assert.Null(await repository.FindAsync(id, Token));

        await repository.SaveAsync(new UserPreferences(id, UserTheme.Light, null, Now), Token);
        await repository.SaveAsync(new UserPreferences(id, UserTheme.System, "de", Now), Token);

        var loaded = await repository.FindAsync(id, Token);
        Assert.Equal(UserTheme.System, loaded?.Theme);
        Assert.Equal("de", loaded?.Locale);
        Assert.Equal(Now, loaded?.UpdatedAt);
        Assert.Null(await repository.FindAsync(UserId.New(), Token));
    }

    [Fact]
    public async Task AcceptsParallelFirstSaves()
    {
        var repository = new MongoUserPreferencesRepository(mongo.NewDatabase());
        var id = UserId.New();

        await Task.WhenAll(Enumerable.Range(0, 8)
            .Select(_ => repository.SaveAsync(new UserPreferences(id, UserTheme.Dark, "en", Now), Token)));

        Assert.Equal(UserTheme.Dark, (await repository.FindAsync(id, Token))?.Theme);
    }
}
