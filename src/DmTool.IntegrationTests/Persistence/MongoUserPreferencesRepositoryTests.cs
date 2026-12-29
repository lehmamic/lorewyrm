using DmTool.Domain.Notifications;
using DmTool.Domain.Users;
using DmTool.Infrastructure.Persistence.Users;
using MongoDB.Bson;
using MongoDB.Driver;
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

        await repository.SaveAsync(new UserPreferences(id, UserTheme.Light, null, null, null, null, Now), Token);
        await repository.SaveAsync(new UserPreferences(id, UserTheme.System, "de", true, MeasurementSystem.Imperial, PaperFormat.Letter, Now, [NotificationKind.SessionMoved]),
            Token);

        var loaded = await repository.FindAsync(id, Token);
        Assert.Equal(UserTheme.System, loaded?.Theme);
        Assert.Equal("de", loaded?.Locale);
        Assert.True(loaded?.StudioHintDismissed);
        Assert.Equal(MeasurementSystem.Imperial, loaded?.MeasurementSystem);
        Assert.Equal(PaperFormat.Letter, loaded?.PaperFormat);
        Assert.Equal([NotificationKind.SessionMoved], loaded!.MutedMails);
        Assert.Equal(Now, loaded?.UpdatedAt);
        Assert.Null(await repository.FindAsync(UserId.New(), Token));
    }

    [Fact]
    public async Task ReadsADocumentWithoutTheFieldsThatCameLater()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoUserPreferencesRepository(database);
        var id = UserId.New();
        await repository.SaveAsync(new UserPreferences(id, UserTheme.Light, "de", true, MeasurementSystem.Imperial, PaperFormat.Letter, Now),
            Token);
        await database.GetCollection<BsonDocument>(UserPreferencesDocument.CollectionName).UpdateOneAsync(
            Builders<BsonDocument>.Filter.Empty,
            Builders<BsonDocument>.Update.Unset("studioHintDismissed").Unset("measurementSystem").Unset("paperFormat").Unset("mutedMails"),
            cancellationToken: Token);

        var loaded = await repository.FindAsync(id, Token);

        Assert.Equal("de", loaded?.Locale);
        Assert.Null(loaded?.StudioHintDismissed);
        Assert.Null(loaded?.MeasurementSystem);
        Assert.Null(loaded?.PaperFormat);
        Assert.Empty(loaded!.MutedMails);
    }

    [Fact]
    public async Task AcceptsParallelFirstSaves()
    {
        var repository = new MongoUserPreferencesRepository(mongo.NewDatabase());
        var id = UserId.New();

        await Task.WhenAll(Enumerable.Range(0, 8)
            .Select(_ => repository.SaveAsync(new UserPreferences(id, UserTheme.Dark, "en", null, null, null, Now), Token)));

        Assert.Equal(UserTheme.Dark, (await repository.FindAsync(id, Token))?.Theme);
    }
}
