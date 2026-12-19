using DmTool.Application.Sessions.Queries.ListSessionLogs;
using Mediator;

namespace DmTool.Server.GraphQL.Sessions;

[ExtendObjectType<SessionModel>]
internal static partial class SessionLogExtensions
{
    [GraphQLDescription("The log entries the viewer may read, oldest first.")]
    public static async Task<IReadOnlyList<SessionLogModel>> GetLogsAsync(
        [Parent] SessionModel session, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListSessionLogsQuery(session.Id), cancellationToken)).Select(SessionLogModel.From)];
}
