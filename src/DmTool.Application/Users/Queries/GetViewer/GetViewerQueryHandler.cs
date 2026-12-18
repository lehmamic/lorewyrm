using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Users.Queries.GetViewer;

[AllowWithoutResourceAuthorization("Returns only the caller's own user.")]
public sealed class GetViewerQueryHandler(ICurrentUser currentUser, IUserRepository users, IAuthorizationPolicy policy)
    : IQueryHandler<GetViewerQuery, UserResponse>
{
    public async ValueTask<UserResponse> Handle(GetViewerQuery query, CancellationToken cancellationToken)
    {
        var user = await users.FindByIdAsync(currentUser.Id, cancellationToken)
                   ?? throw new InvalidOperationException("The signed-in user has not been provisioned.");

        return user.ToResponse(policy.IsAdministrator);
    }
}
