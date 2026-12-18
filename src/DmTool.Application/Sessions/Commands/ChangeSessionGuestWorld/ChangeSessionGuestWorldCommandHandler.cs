using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain.Authorization;
using DmTool.Domain.Worlds;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ChangeSessionGuestWorld;

public sealed class ChangeSessionGuestWorldCommandHandler(
    SessionEditor editor, IWorldRepository worlds, IAuthorizationPolicy policy)
    : ICommandHandler<ChangeSessionGuestWorldCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(
        ChangeSessionGuestWorldCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.GuestWorld,
            (campaign, token) => EnsureGuestAsync(command.WorldId, campaign.WorldId, token),
            (session, now) => session.ChangeGuestWorld(command.WorldId, now),
            cancellationToken);

    private async Task EnsureGuestAsync(WorldId? guestWorldId, WorldId homeWorldId, CancellationToken cancellationToken)
    {
        if (guestWorldId is not { } worldId)
        {
            return;
        }

        if (worldId == homeWorldId)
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
