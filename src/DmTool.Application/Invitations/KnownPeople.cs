using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Users;

namespace DmTool.Application.Invitations;

public sealed class KnownPeople(ICampaignRepository campaigns, IWorldRepository worlds, ICurrentUser currentUser)
{
    public async Task<IReadOnlySet<UserId>> ListAsync(CancellationToken cancellationToken)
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

        people.Remove(caller);
        return people;
    }
}
