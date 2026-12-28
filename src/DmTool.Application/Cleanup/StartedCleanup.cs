using DmTool.Application.Abstractions.Identity;
using DmTool.Domain.Cleanups;
using NodaTime;

namespace DmTool.Application.Cleanup;

public sealed record StartedCleanup(CleanupId Id, Instant StartedAt, Guid AdministratorId)
{
    internal static StartedCleanup Now(ICurrentUser currentUser, IClock clock) =>
        new(CleanupId.New(), clock.GetCurrentInstant(), currentUser.Id.Value);
}
