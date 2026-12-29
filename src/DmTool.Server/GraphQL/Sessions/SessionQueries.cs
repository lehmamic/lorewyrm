using DmTool.Application.Sessions.Queries.ListMySessions;
using DmTool.Application.Sessions.Queries.ListNewSessionLogs;
using Mediator;

namespace DmTool.Server.GraphQL.Sessions;

[ExtendObjectType<Query>]
internal static partial class SessionQueries
{
    [GraphQLDescription("The sessions of every campaign the viewer belongs to.")]
    public static async Task<IReadOnlyList<SessionModel>> GetMySessionsAsync(
        [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListMySessionsQuery(), cancellationToken)).Select(SessionModel.From)];

    [GraphQLDescription("The newest log entries others shared in the last 30 days, five unless first says otherwise, across the campaigns of the viewer.")]
    public static async Task<IReadOnlyList<NewSessionLogModel>> GetNewSessionLogsAsync(
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        [GraphQLDescription("At most 50. Ask for one more than you show to know whether there are more.")]
        int first = ListNewSessionLogsQuery.DefaultLimit) =>
        [.. (await mediator.Send(new ListNewSessionLogsQuery(first), cancellationToken)).Select(NewSessionLogModel.From)];
}
