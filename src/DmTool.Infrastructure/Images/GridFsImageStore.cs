using DmTool.Application.Abstractions.Images;
using DmTool.Domain.Images;
using DmTool.Domain.Users;
using MongoDB.Bson;
using MongoDB.Driver;
using MongoDB.Driver.GridFS;
using NodaTime;

namespace DmTool.Infrastructure.Images;

internal sealed class GridFsImageStore(IMongoDatabase database) : IImageStore
{
    public const string BucketName = "images";

    private const string ContentTypeKey = "contentType";
    private const string UploadedByKey = "uploadedBy";
    private const string UploadedAtKey = "uploadedAt";

    private readonly GridFSBucket<Guid> _bucket = new(database, new GridFSBucketOptions { BucketName = BucketName });

    public async Task SaveAsync(StoredImage image, CancellationToken cancellationToken)
    {
        if (!await ExistsAsync(image.Id, cancellationToken))
        {
            await DeleteLeftoverChunksAsync(image.Id, cancellationToken);
        }

        await _bucket.UploadFromBytesAsync(
            image.Id.Value,
            image.Id.Value.ToString(),
            image.Data,
            new GridFSUploadOptions
            {
                Metadata = new BsonDocument
                {
                    [ContentTypeKey] = image.ContentType,
                    [UploadedByKey] = image.UploadedBy is { } uploader
                        ? new BsonBinaryData(uploader.Value, GuidRepresentation.Standard)
                        : BsonNull.Value,
                    [UploadedAtKey] = new BsonDateTime(image.UploadedAt.ToDateTimeUtc()),
                },
            },
            cancellationToken);
    }

    public async Task<bool> ExistsAsync(ImageId id, CancellationToken cancellationToken)
    {
        using var cursor = await _bucket.FindAsync(
            Builders<GridFSFileInfo<Guid>>.Filter.Eq(file => file.Id, id.Value),
            new GridFSFindOptions<Guid> { Limit = 1 },
            cancellationToken);
        return await cursor.AnyAsync(cancellationToken);
    }

    public async Task<StoredImage?> FindAsync(ImageId id, CancellationToken cancellationToken)
    {
        using var cursor = await _bucket.FindAsync(
            Builders<GridFSFileInfo<Guid>>.Filter.Eq(file => file.Id, id.Value),
            cancellationToken: cancellationToken);
        var info = await cursor.FirstOrDefaultAsync(cancellationToken);

        if (info is null)
        {
            return null;
        }

        var data = await _bucket.DownloadAsBytesAsync(id.Value, cancellationToken: cancellationToken);
        var metadata = info.Metadata;

        return new StoredImage(
            id,
            metadata[ContentTypeKey].AsString,
            data,
            metadata.GetValue(UploadedByKey, BsonNull.Value) is BsonBinaryData uploader
                ? UserId.From(uploader.ToGuid(GuidRepresentation.Standard))
                : null,
            Instant.FromDateTimeUtc(metadata[UploadedAtKey].ToUniversalTime()));
    }

    private async Task DeleteLeftoverChunksAsync(ImageId id, CancellationToken cancellationToken)
    {
        try
        {
            await _bucket.DeleteAsync(id.Value, cancellationToken);
        }
        catch (GridFSFileNotFoundException)
        {
            // The driver deletes the chunks first and then misses the file.
        }
    }
}
