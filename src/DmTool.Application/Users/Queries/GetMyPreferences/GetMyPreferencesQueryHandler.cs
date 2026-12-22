using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Users;
using Mediator;

namespace DmTool.Application.Users.Queries.GetMyPreferences;

[AllowWithoutResourceAuthorization("Returns only the caller's own preferences.")]
public sealed class GetMyPreferencesQueryHandler(ICurrentUser currentUser, IUserPreferencesRepository repository)
    : IQueryHandler<GetMyPreferencesQuery, UserPreferencesResponse>
{
    public async ValueTask<UserPreferencesResponse> Handle(
        GetMyPreferencesQuery query, CancellationToken cancellationToken)
    {
        var preferences = await repository.FindAsync(currentUser.Id, cancellationToken)
                          ?? UserPreferences.For(currentUser.Id);

        return preferences.ToResponse();
    }
}
