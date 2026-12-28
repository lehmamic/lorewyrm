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
        var cleanup = StartedCleanup.Now(currentUser, clock);
        ImageId[] ids = [.. (await orphaned.ListAsync(cancellationToken)).Select(image => image.Id)];
        if (ids.Length > 0)
        {
            await journal.AddAsync(cleanup, new CleanedUpImages(ids), cancellationToken);
            await images.DeleteAsync(ids, cleanup.StartedAt + JournaledCleanup.Retention, cancellationToken);
            foreach (var id in ids)
            {
                LogDeleted(id.Value, cleanup.AdministratorId, cleanup.Id.Value);
            }
        }

        return CleanupResponse.Of(cleanup, ids.Length, kept: 0);
    }

    [LoggerMessage(
        Level = LogLevel.Information,
        Message = "The image {ImageId} was deleted by {AdministratorId} in the cleanup {CleanupId}.")]
    private partial void LogDeleted(Guid imageId, Guid administratorId, Guid cleanupId);
}
