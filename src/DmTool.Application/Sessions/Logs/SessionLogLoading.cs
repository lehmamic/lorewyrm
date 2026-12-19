using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Sessions;

namespace DmTool.Application.Sessions.Logs;

internal static class SessionLogLoading
{
    public const string Resource = "session log";

    public static async Task<SessionLog> LoadAsync(
        this ISessionLogRepository logs, SessionLogId id, CancellationToken cancellationToken) =>
        await logs.FindByIdAsync(id, cancellationToken) ?? throw new ResourceNotFoundException(Resource);
}
