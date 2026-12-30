using DmTool.Application.Abstractions.Images;
using DmTool.Domain.Images;
using DmTool.Domain.Users;
using DmTool.Infrastructure.Images;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class GridFsImageStoreTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task StoresAndLoadsAnImageWithItsMetadata()
    {
        var store = new GridFsImageStore(mongo.NewDatabase());
        var image = new StoredImage(ImageId.New(), "image/webp", [1, 2, 3], UserId.New(), WorldFactory.CreatedAt);

        await store.SaveAsync(image, Token);
        var loaded = await store.FindAsync(image.Id, Token);

        Assert.NotNull(loaded);
        Assert.Equal(image.ContentType, loaded.ContentType);
        Assert.Equal(image.Data, loaded.Data);
        Assert.Equal(image.UploadedBy, loaded.UploadedBy);
        Assert.Equal(image.UploadedAt, loaded.UploadedAt);
        Assert.Null(await store.FindAsync(ImageId.New(), Token));
    }

    [Fact]
    public async Task StoresAnImageWithoutUploader()
    {
        var store = new GridFsImageStore(mongo.NewDatabase());
        var image = new StoredImage(ImageId.New(), "image/png", [1, 2, 3], null, WorldFactory.CreatedAt);

        Assert.False(await store.ExistsAsync(image.Id, Token));
        await store.SaveAsync(image, Token);

        Assert.True(await store.ExistsAsync(image.Id, Token));
        Assert.Null((await store.FindAsync(image.Id, Token))!.UploadedBy);
    }

    [Fact]
    public async Task SavesAnImageWhoseEarlierUploadLeftChunksBehind()
    {
        var database = mongo.NewDatabase();
        var store = new GridFsImageStore(database);
        await store.SaveAsync(new StoredImage(ImageId.New(), "image/png", [9], null, WorldFactory.CreatedAt), Token);
        var image = new StoredImage(ImageId.New(), "image/png", [1, 2, 3], null, WorldFactory.CreatedAt);
        await database.GetCollection<BsonDocument>($"{GridFsImageStore.BucketName}.chunks").InsertOneAsync(
            new BsonDocument
            {
                ["_id"] = ObjectId.GenerateNewId(),
                ["files_id"] = new BsonBinaryData(image.Id.Value, GuidRepresentation.Standard),
                ["n"] = 0,
                ["data"] = new BsonBinaryData([7, 7]),
            },
            cancellationToken: Token);

        await store.SaveAsync(image, Token);

        Assert.Equal(image.Data, (await store.FindAsync(image.Id, Token))!.Data);
    }

    [Fact]
    public async Task ADeletedImageIsGoneAtOnceExpiresAndComesBackWithTheUndo()
    {
        var database = mongo.NewDatabase();
        await new ImageIndexes().CreateAsync(database, Token);
        var store = new GridFsImageStore(database);
        var image = new StoredImage(ImageId.New(), "image/png", [1, 2, 3], UserId.New(), WorldFactory.CreatedAt);
        var ofPack = new StoredImage(ImageId.New(), "image/png", [4], null, WorldFactory.CreatedAt);
        await store.SaveAsync(image, Token);
        await store.SaveAsync(ofPack, Token);
        Assert.Equivalent(
            new[]
            {
                new StoredImageInfo(image.Id, "image/png", image.UploadedBy, WorldFactory.CreatedAt, 3),
                new StoredImageInfo(ofPack.Id, "image/png", UploadedBy: null, WorldFactory.CreatedAt, 1),
            },
            await store.ListAsync(Token),
            strict: true);

        var expiresAt = SystemClock.Instance.GetCurrentInstant() + Duration.FromHours(1);
        await store.DeleteAsync([image.Id], expiresAt, Token);

        Assert.False(await store.ExistsAsync(image.Id, Token));
        Assert.Null(await store.FindAsync(image.Id, Token));
        Assert.Null(await store.FindInfoAsync(image.Id, Token));
        Assert.Equal(ofPack.Id, Assert.Single(await store.ListAsync(Token)).Id);
        foreach (var collection in new[] { GridFsImageStore.FilesCollectionName, GridFsImageStore.ChunksCollectionName })
        {
            var documents = database.GetCollection<BsonDocument>(collection);
            Assert.Equal(1, await documents.CountDocumentsAsync(
                Builders<BsonDocument>.Filter.Exists(GridFsImageStore.ExpiresAtKey), cancellationToken: Token));
            Assert.Contains(
                await (await documents.Indexes.ListAsync(Token)).ToListAsync(Token),
                index => index.Contains("expireAfterSeconds"));
        }

        await store.RestoreAsync([image.Id], Token);
        Assert.Equal(image.Data, (await store.FindAsync(image.Id, Token))!.Data);
    }

    [Fact]
    public async Task ADeletedImageCanBeSavedAgain()
    {
        var store = new GridFsImageStore(mongo.NewDatabase());
        var image = new StoredImage(ImageId.New(), "image/png", [1, 2, 3], null, WorldFactory.CreatedAt);
        await store.SaveAsync(image, Token);
        await store.DeleteAsync([image.Id], WorldFactory.CreatedAt, Token);

        await store.SaveAsync(image, Token);

        Assert.Equal(image.Data, (await store.FindAsync(image.Id, Token))!.Data);
    }

    [Fact]
    public async Task SavingAStoredImageAgainKeepsIt()
    {
        var store = new GridFsImageStore(mongo.NewDatabase());
        var image = new StoredImage(ImageId.New(), "image/png", [1, 2, 3], null, WorldFactory.CreatedAt);
        await store.SaveAsync(image, Token);

        await Assert.ThrowsAnyAsync<MongoException>(() => store.SaveAsync(image, Token));

        Assert.Equal(image.Data, (await store.FindAsync(image.Id, Token))!.Data);
    }
}
