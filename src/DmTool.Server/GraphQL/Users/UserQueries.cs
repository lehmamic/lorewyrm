using DmTool.Application.Users.Queries.GetViewer;
using Mediator;

namespace DmTool.Server.GraphQL.Users;

[ExtendObjectType<Query>]
public sealed class UserQueries
{
    public async Task<UserModel> GetViewer([Service] IMediator mediator, CancellationToken cancellationToken) =>
        UserModel.From(await mediator.Send(new GetViewerQuery(), cancellationToken));
}
