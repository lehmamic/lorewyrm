using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using DmTool.Domain.Compendium;
using Mediator;
using NodaTime;

namespace DmTool.Application.Cleanup.Commands.DeleteRemovedContent;

public sealed class DeleteRemovedContentCommandHandler(
    CompendiumUsage usage,
    RemovedContentCleanup cleanup,
    ContentPackWriteLock writeLock,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<DeleteRemovedContentCommand, CleanupResponse>
{
    public async ValueTask<CleanupResponse> Handle(
        DeleteRemovedContentCommand command, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();
        if (command.Items.Any(item => item is { EntryId: null, PackId: null }))
        {
            throw new InvalidInputException("Name an entry, a content pack or both.");
        }

        using var held = await writeLock.AcquireAsync(cancellationToken);
        var content = await usage.LoadAsync(LocalizedText.Fallback, cancellationToken);
        var subjects = command.Items.Distinct()
            .Select(item => content.Find(item.EntryId, item.PackId))
            .OfType<RemovedSubject>()
            .ToLookup(content.IsUsed);

        var started = StartedCleanup.Now(currentUser, clock);
        RemovedSubject[] unused = [.. subjects[false]];
        await cleanup.DeleteAsync(started, unused, content, cancellationToken);

        return CleanupResponse.Of(started, unused.Length, subjects[true].Count());
    }
}
