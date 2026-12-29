using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Images;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Domain.Images;
using Mediator;
using Microsoft.Extensions.Logging;
using NodaTime;

namespace DmTool.Application.Cleanup.Commands.DeleteOrphanedImages;

public sealed partial class DeleteOrphanedImagesCommandHandler(
    OrphanedImages orphaned,
    IImageStore images,
    ICleanupJournal journal,
    ContentPackWriteLock writeLock,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy,
    IClock clock,
    ILogger<DeleteOrphanedImagesCommandHandler> logger)
    : ICommandHandler<DeleteOrphanedImagesCommand, CleanupResponse>
{
    public async ValueTask<CleanupResponse> Handle(
        DeleteOrphanedImagesCommand command, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        using var held = await writeLock.AcquireAsync(cancellationToken);
        // Repairs what a deletion that broke off left marked
        await images.RestoreAsync([.. await orphaned.ListUsedAsync(cancellationToken)], cancellationToken);
        var cleanup = StartedCleanup.Now(currentUser, clock);
        ImageId[] ids = [.. (await orphaned.ListAsync(cancellationToken)).Select(image => image.Id)];
        var deleted = 0;
        if (ids.Length > 0)
        {
            await journal.AddAsync(cleanup, new CleanedUpImages(ids), cancellationToken);
            await images.DeleteAsync(ids, cleanup.StartedAt + JournaledCleanup.Retention, cancellationToken);

            // Somebody may have picked one of them just before it was deleted
            var used = await orphaned.ListUsedAsync(cancellationToken);
            ImageId[] kept = [.. ids.Where(used.Contains)];
            await images.RestoreAsync(kept, cancellationToken);
            deleted = ids.Length - kept.Length;
            foreach (var id in ids.Except(kept))
            {
                LogDeleted(id.Value, cleanup.AdministratorId, cleanup.Id.Value);
            }
        }

        return CleanupResponse.Of(cleanup, deleted, ids.Length - deleted);
    }

    [LoggerMessage(
        Level = LogLevel.Information,
        Message = "The image {ImageId} was deleted by {AdministratorId} in the cleanup {CleanupId}.")]
    private partial void LogDeleted(Guid imageId, Guid administratorId, Guid cleanupId);
}
