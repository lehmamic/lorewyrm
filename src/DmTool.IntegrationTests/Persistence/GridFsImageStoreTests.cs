using DmTool.Application.Abstractions.Images;
using DmTool.Domain.Images;
using DmTool.Domain.Users;
using DmTool.Infrastructure.Images;
using DmTool.Testing;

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
}
