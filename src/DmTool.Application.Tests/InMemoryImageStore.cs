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

    public Task<StoredImage?> FindAsync(ImageId id, CancellationToken cancellationToken) =>
        Task.FromResult(_deleted.ContainsKey(id) ? null : _images.GetValueOrDefault(id));

    public async Task<StoredImageInfo?> FindInfoAsync(ImageId id, CancellationToken cancellationToken) =>
        await FindAsync(id, cancellationToken) is { } image ? ToInfo(image) : null;

    public Task<IReadOnlyList<StoredImageInfo>> ListAsync(CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<StoredImageInfo>>(
        [
            .. _images.Values.Where(image => !_deleted.ContainsKey(image.Id))
                .Select(ToInfo),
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

    private static StoredImageInfo ToInfo(StoredImage image) =>
        new(image.Id, image.ContentType, image.UploadedBy, image.UploadedAt, image.Data.Length);
}
