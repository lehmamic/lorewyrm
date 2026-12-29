using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using DmTool.Domain.Cleanups;
using Mediator;
using Microsoft.Extensions.Logging;
using NodaTime;

namespace DmTool.Application.Cleanup.Commands.UndoCleanup;

public sealed partial class UndoCleanupCommandHandler(
    ICleanupJournal journal,
    CleanupRestorer restorer,
    ContentPackWriteLock writeLock,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy,
    IClock clock,
    ILogger<UndoCleanupCommandHandler> logger)
    : ICommandHandler<UndoCleanupCommand, Guid>
{
    public async ValueTask<Guid> Handle(UndoCleanupCommand command, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        using var held = await writeLock.AcquireAsync(cancellationToken);
        if (!CleanupId.TryFrom(command.Id, out var id)
            || await journal.FindAsync(id, cancellationToken) is not { } cleanup
            || !cleanup.CanBeUndone(clock.GetCurrentInstant()))
        {
            throw new InvalidInputException("This cleanup can no longer be undone.");
        }

        await restorer.RestoreAsync(cleanup, cancellationToken);
        await journal.DeleteAsync(id, cancellationToken);
        LogUndone(command.Id, currentUser.Id.Value);

        return command.Id;
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "The cleanup {CleanupId} was undone by {AdministratorId}.")]
    private partial void LogUndone(Guid cleanupId, Guid administratorId);
}
