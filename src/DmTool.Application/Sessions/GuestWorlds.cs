using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Worlds;

namespace DmTool.Application.Sessions;

internal static class GuestWorlds
{
    public static async Task EnsureGuestAsync(
        this IWorldRepository worlds,
        WorldId? guestWorldId,
        Campaign campaign,
        IAuthorizationPolicy policy,
        CancellationToken cancellationToken)
    {
        if (guestWorldId is not { } worldId)
        {
            return;
        }

        if (worldId == campaign.WorldId)
        {
            throw new InvalidInputException("The campaign already plays in this world.");
        }

        if (await worlds.FindByIdAsync(worldId, cancellationToken) is not { IsDeleted: false } world
            || !policy.Can(world.Members, WorldPermission.View))
        {
            throw new ReferenceNotFoundException("The guest world is not available.");
        }
    }
}
