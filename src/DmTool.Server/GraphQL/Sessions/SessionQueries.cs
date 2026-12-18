using DmTool.Application.Sessions.Queries.ListMySessions;
using Mediator;

namespace DmTool.Server.GraphQL.Sessions;

[ExtendObjectType<Query>]
internal static partial class SessionQueries
{
    [GraphQLDescription("The sessions of every campaign the viewer belongs to.")]
    public static async Task<IReadOnlyList<SessionModel>> GetMySessionsAsync(
        [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListMySessionsQuery(), cancellationToken)).Select(SessionModel.From)];
}
