using DmTool.Application.Abstractions.Images;
using DmTool.Domain.Images;
using NodaTime;

namespace DmTool.Application.Tests;

internal sealed class InMemoryImageStore : IImageStore
{
    private readonly Dictionary<ImageId, StoredImage> _images = [];
    private readonly Dictionary<ImageId, Instant> _deleted = [];

    public IReadOnlyDictionary<ImageId, Instant> Deleted => _deleted;

    public Action? AfterDelete { get; set; }

    public Task SaveAsync(StoredImage image, CancellationToken cancellationToken)
    {
        _images[image.Id] = image;
        _deleted.Remove(image.Id);
        return Task.CompletedTask;
    }

    public Task<bool> ExistsAsync(ImageId id, CancellationToken cancellationToken) =>
        Task.FromResult(_images.ContainsKey(id) && !_deleted.ContainsKey(id));

    public Task<StoredImageOrigin?> FindAsync(ImageId id, CancellationToken cancellationToken) =>
        Task.FromResult(Existing(id) is { } image ? new StoredImageOrigin(image.ContentType, image.UploadedBy) : null);

    public Task<byte[]?> ReadAsync(ImageId id, CancellationToken cancellationToken) =>
        Task.FromResult(Existing(id)?.Data);

    public Task<IReadOnlyList<StoredImageInfo>> ListAsync(CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<StoredImageInfo>>(
        [
            .. _images.Values.Where(image => !_deleted.ContainsKey(image.Id))
                .Select(image => new StoredImageInfo(image.Id, image.UploadedBy is not null, image.UploadedAt, image.Data.Length)),
        ]);

    public Task DeleteAsync(IReadOnlyCollection<ImageId> ids, Instant expiresAt, CancellationToken cancellationToken)
    {
        foreach (var id in ids)
        {
            _deleted[id] = expiresAt;
        }

        AfterDelete?.Invoke();
        return Task.CompletedTask;
    }

    public Task RestoreAsync(IReadOnlyCollection<ImageId> ids, CancellationToken cancellationToken)
    {
        foreach (var id in ids)
        {
            _deleted.Remove(id);
        }

        return Task.CompletedTask;
    }

    private StoredImage? Existing(ImageId id) => _deleted.ContainsKey(id) ? null : _images.GetValueOrDefault(id);
}
