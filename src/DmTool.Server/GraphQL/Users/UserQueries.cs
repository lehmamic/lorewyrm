using DmTool.Application.Users.Queries.GetMyPreferences;
using DmTool.Application.Users.Queries.GetViewer;
using Mediator;

namespace DmTool.Server.GraphQL.Users;

[ExtendObjectType<Query>]
public sealed class UserQueries
{
    public async Task<UserModel> GetViewer([Service] IMediator mediator, CancellationToken cancellationToken) =>
        UserModel.From(await mediator.Send(new GetViewerQuery(), cancellationToken));

    [GraphQLDescription("The preferences of the viewer. A field is null as long as the viewer has not chosen a value.")]
    public async Task<UserPreferencesModel> GetMyPreferences(
        [Service] IMediator mediator, CancellationToken cancellationToken) =>
        UserPreferencesModel.From(await mediator.Send(new GetMyPreferencesQuery(), cancellationToken));
}
