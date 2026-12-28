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
    public const string FilesCollectionName = BucketName + ".files";
    public const string ChunksCollectionName = BucketName + ".chunks";
    public const string ExpiresAtKey = "expiresAt";

    private const int WriteBatchSize = 1000;
    private const string ContentTypeKey = "contentType";
    private const string UploadedByKey = "uploadedBy";
    private const string UploadedAtKey = "uploadedAt";

    private readonly GridFSBucket<Guid> _bucket = new(database, new GridFSBucketOptions { BucketName = BucketName });

    private readonly IMongoCollection<BsonDocument> _files = database.GetCollection<BsonDocument>(FilesCollectionName);

    private readonly IMongoCollection<BsonDocument> _chunks = database.GetCollection<BsonDocument>(ChunksCollectionName);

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
            IsStored(id),
            new GridFSFindOptions<Guid> { Limit = 1 },
            cancellationToken);
        return await cursor.AnyAsync(cancellationToken);
    }

    public async Task<StoredImage?> FindAsync(ImageId id, CancellationToken cancellationToken)
    {
        using var cursor = await _bucket.FindAsync(IsStored(id), cancellationToken: cancellationToken);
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

    public async Task<IReadOnlyList<StoredImageInfo>> ListAsync(CancellationToken cancellationToken)
    {
        using var cursor = await _bucket.FindAsync(IsNotDeleted(), cancellationToken: cancellationToken);
        return
        [
            .. (await cursor.ToListAsync(cancellationToken)).Select(file => new StoredImageInfo(
                ImageId.From(file.Id),
                file.Metadata.GetValue(UploadedByKey, BsonNull.Value) is BsonBinaryData,
                Instant.FromDateTimeUtc(file.Metadata[UploadedAtKey].ToUniversalTime()),
                file.Length)),
        ];
    }

    public Task DeleteAsync(IReadOnlyCollection<ImageId> ids, Instant expiresAt, CancellationToken cancellationToken) =>
        UpdateAsync(
            ids,
            Builders<BsonDocument>.Update.Set(ExpiresAtKey, new BsonDateTime(expiresAt.ToDateTimeUtc())),
            cancellationToken);

    public Task RestoreAsync(IReadOnlyCollection<ImageId> ids, CancellationToken cancellationToken) =>
        UpdateAsync(ids, Builders<BsonDocument>.Update.Unset(ExpiresAtKey), cancellationToken);

    private async Task UpdateAsync(
        IReadOnlyCollection<ImageId> ids, UpdateDefinition<BsonDocument> update, CancellationToken cancellationToken)
    {
        foreach (var batch in ids.Select(id => new BsonBinaryData(id.Value, GuidRepresentation.Standard)).Chunk(WriteBatchSize))
        {
            await _chunks.UpdateManyAsync(
                Builders<BsonDocument>.Filter.In("files_id", batch), update, cancellationToken: cancellationToken);
            await _files.UpdateManyAsync(
                Builders<BsonDocument>.Filter.In("_id", batch), update, cancellationToken: cancellationToken);
        }
    }

    private static FilterDefinition<GridFSFileInfo<Guid>> IsNotDeleted() =>
        Builders<GridFSFileInfo<Guid>>.Filter.Exists(ExpiresAtKey, exists: false);

    private static FilterDefinition<GridFSFileInfo<Guid>> IsStored(ImageId id) =>
        Builders<GridFSFileInfo<Guid>>.Filter.Eq(file => file.Id, id.Value) & IsNotDeleted();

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
