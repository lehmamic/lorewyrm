using DmTool.Application.Authorization;
using DmTool.Application.Sessions.Queries.GetSession;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Server.GraphQL.Sessions;

[Node]
[ObjectType<SessionModel>]
internal static partial class SessionNode
{
    [NodeResolver]
    public static async Task<SessionModel?> GetSessionAsync(
        SessionId id, [Service] IMediator mediator, CancellationToken cancellationToken)
    {
        try
        {
            return SessionModel.From(await mediator.Send(new GetSessionQuery(id), cancellationToken));
        }
        catch (ResourceNotFoundException)
        {
            return null;
        }
    }
}
