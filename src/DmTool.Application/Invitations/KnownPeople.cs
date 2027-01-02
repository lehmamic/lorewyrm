using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Users;

namespace DmTool.Application.Invitations;

public sealed class KnownPeople(
    ICampaignRepository campaigns,
    IWorldRepository worlds,
    IUserRepository users,
    IAuthorizationPolicy policy,
    ICurrentUser currentUser)
{
    public async Task<IReadOnlyList<User>> ListAsync(CancellationToken cancellationToken)
    {
        var people = policy.IsAdministrator
            ? (await users.SearchAsync(null, null, 0, int.MaxValue, cancellationToken)).Users
            : await users.FindByIdsAsync([.. await ListSharingAsync(cancellationToken)], cancellationToken);

        return [.. people.Where(user => user.Id != currentUser.Id)];
    }

    public async Task<bool> IncludesAsync(UserId user, CancellationToken cancellationToken) =>
        user != currentUser.Id
        && (policy.IsAdministrator
            ? await users.FindByIdAsync(user, cancellationToken) is not null
            : (await ListSharingAsync(cancellationToken)).Contains(user));

    private async Task<IReadOnlySet<UserId>> ListSharingAsync(CancellationToken cancellationToken)
    {
        var caller = currentUser.Id;
        var people = new HashSet<UserId>();

        foreach (var campaign in await campaigns.ListForMemberAsync(caller, cancellationToken))
        {
            people.UnionWith(campaign.Members.Roles.Keys);
        }

        foreach (var world in await worlds.ListForMemberAsync(caller, cancellationToken))
        {
            people.UnionWith(world.Members.DirectMembers);
        }

        return people;
    }
}
