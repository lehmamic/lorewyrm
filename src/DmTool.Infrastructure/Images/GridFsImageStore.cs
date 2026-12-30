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

    public async Task<StoredImageOrigin?> FindAsync(ImageId id, CancellationToken cancellationToken)
    {
        using var cursor = await _bucket.FindAsync(IsStored(id), cancellationToken: cancellationToken);
        var info = await cursor.FirstOrDefaultAsync(cancellationToken);

        if (info is null)
        {
            return null;
        }

        return new StoredImageOrigin(
            info.Metadata[ContentTypeKey].AsString,
            info.Metadata.GetValue(UploadedByKey, BsonNull.Value) is BsonBinaryData uploader
                ? UserId.From(uploader.ToGuid(GuidRepresentation.Standard))
                : null);
    }

    public async Task<byte[]?> ReadAsync(ImageId id, CancellationToken cancellationToken)
    {
        try
        {
            return await _bucket.DownloadAsBytesAsync(id.Value, cancellationToken: cancellationToken);
        }
        catch (GridFSFileNotFoundException)
        {
            return null;
        }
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

    // The file first and back last, so that a stored file always has all its chunks
    public async Task DeleteAsync(
        IReadOnlyCollection<ImageId> ids, Instant expiresAt, CancellationToken cancellationToken)
    {
        var expire = Builders<BsonDocument>.Update.Set(ExpiresAtKey, new BsonDateTime(expiresAt.ToDateTimeUtc()));
        await UpdateAsync(_files, "_id", ids, expire, cancellationToken);
        await UpdateAsync(_chunks, "files_id", ids, expire, cancellationToken);
    }

    public async Task RestoreAsync(IReadOnlyCollection<ImageId> ids, CancellationToken cancellationToken)
    {
        var keep = Builders<BsonDocument>.Update.Unset(ExpiresAtKey);
        await UpdateAsync(_chunks, "files_id", ids, keep, cancellationToken);
        await UpdateAsync(_files, "_id", ids, keep, cancellationToken);
    }

    private static async Task UpdateAsync(
        IMongoCollection<BsonDocument> collection,
        string key,
        IReadOnlyCollection<ImageId> ids,
        UpdateDefinition<BsonDocument> update,
        CancellationToken cancellationToken)
    {
        foreach (var batch in ids.Select(id => new BsonBinaryData(id.Value, GuidRepresentation.Standard)).Chunk(WriteBatchSize))
        {
            await collection.UpdateManyAsync(
                Builders<BsonDocument>.Filter.In(key, batch), update, cancellationToken: cancellationToken);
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
