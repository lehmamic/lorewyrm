using DmTool.Application.Abstractions.Images;
using DmTool.Domain.Images;
using DmTool.Domain.Users;
using DmTool.Infrastructure.Images;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;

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
    public async Task SavingAStoredImageAgainKeepsIt()
    {
        var store = new GridFsImageStore(mongo.NewDatabase());
        var image = new StoredImage(ImageId.New(), "image/png", [1, 2, 3], null, WorldFactory.CreatedAt);
        await store.SaveAsync(image, Token);

        await Assert.ThrowsAnyAsync<MongoException>(() => store.SaveAsync(image, Token));

        Assert.Equal(image.Data, (await store.FindAsync(image.Id, Token))!.Data);
    }
}
