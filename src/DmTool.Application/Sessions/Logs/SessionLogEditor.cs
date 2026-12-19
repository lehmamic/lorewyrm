using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Application.Sessions.Logs;

public sealed class SessionLogEditor(
    ISessionLogRepository logs, SessionLogAccess access, SessionLogResponses responses, IClock clock)
{
    public Task<SessionLogResponse> EditAsync(
        SessionLogId id,
        IAuthorizationPolicy policy,
        Action<SessionLog, Instant> change,
        CancellationToken cancellationToken) =>
        EditAsync(id, policy, (_, _) => Task.CompletedTask, change, cancellationToken);

    public async Task<SessionLogResponse> EditAsync(
        SessionLogId id,
        IAuthorizationPolicy policy,
        Func<SessionLog, Campaign, Task> verify,
        Action<SessionLog, Instant> change,
        CancellationToken cancellationToken)
    {
        var log = await logs.LoadAsync(id, cancellationToken);
        var campaign = await access.AuthorizeChangeAsync(log, policy, cancellationToken);
        await verify(log, campaign);

        change(log, clock.GetCurrentInstant());
        await logs.UpdateAsync(log, cancellationToken);

        return await responses.CreateAsync(log, campaign, cancellationToken);
    }
}
