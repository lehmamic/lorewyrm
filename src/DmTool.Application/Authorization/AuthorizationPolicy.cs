using DmTool.Application.Abstractions.Identity;
using DmTool.Domain.Authorization;
using DmTool.Domain.Users;

namespace DmTool.Application.Authorization;

internal sealed class AuthorizationPolicy(ICurrentUser currentUser) : IAuthorizationPolicy
{
    private const string Campaign = "campaign";
    private const string World = "world";

    public bool IsAdministrator => currentUser.IsAuthenticated && currentUser.IsAdministrator;

    public bool IsPackagePublisher =>
        IsAdministrator || (currentUser.IsAuthenticated && currentUser.IsPackagePublisher);

    public bool IsCurrentUser(UserId user) => CurrentUserId() == user;

    public bool Can(CampaignMembers members, CampaignPermission permission) =>
        CurrentUserId() is { } user && members.Allows(user, permission);

    public bool Can(WorldMembers members, WorldPermission permission) =>
        CurrentUserId() is { } user && members.Allows(user, permission);

    public CampaignRole? RoleIn(CampaignMembers members) =>
        CurrentUserId() is { } user ? members.RoleOf(user) : null;

    public WorldRole? RoleIn(WorldMembers members) => CurrentUserId() is { } user ? members.RoleOf(user) : null;

    public void EnsureCan(CampaignMembers members, CampaignPermission permission)
    {
        var user = RequireUser();

        if (!members.IsMember(user))
        {
            throw new ResourceNotFoundException(Campaign);
        }

        if (!members.Allows(user, permission))
        {
            throw new AccessDeniedException($"Your role in this campaign does not allow '{permission}'.");
        }
    }

    public void EnsureCan(WorldMembers members, WorldPermission permission)
    {
        var user = RequireUser();

        if (!members.IsMember(user))
        {
            throw new ResourceNotFoundException(World);
        }

        if (!members.Allows(user, permission))
        {
            throw new AccessDeniedException($"Your role in this world does not allow '{permission}'.");
        }
    }

    public void EnsureAdministrator()
    {
        RequireUser();

        if (!IsAdministrator)
        {
            throw new AccessDeniedException("Only administrators may do this.");
        }
    }

    public void EnsurePackagePublisher()
    {
        RequireUser();

        if (!IsPackagePublisher)
        {
            throw new AccessDeniedException("Only administrators and package publishers may do this.");
        }
    }

    public T? Reveal<T>(GameMasterSecret<T> secret, CampaignMembers members)
        where T : class =>
        secret.RevealTo(CurrentUserId() is { } user ? members.RoleOf(user) : null);

    private UserId? CurrentUserId() => currentUser.IsAuthenticated ? currentUser.Id : null;

    private UserId RequireUser() =>
        CurrentUserId() ?? throw new AccessDeniedException("You need to sign in.");
}
