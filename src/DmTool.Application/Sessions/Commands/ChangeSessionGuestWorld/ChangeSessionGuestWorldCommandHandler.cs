using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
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
            (campaign, token) => worlds.EnsureGuestAsync(command.WorldId, campaign, policy, token),
            (session, now) => session.ChangeGuestWorld(command.WorldId, now),
            cancellationToken);
}
