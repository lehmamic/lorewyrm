using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain.Authorization;
using DmTool.Domain.Worlds;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Commands.ChangeSessionGuestWorld;

public sealed class ChangeSessionGuestWorldCommandHandler(
    ISessionRepository sessions,
    IWorldRepository worlds,
    SessionAccess access,
    SessionResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<ChangeSessionGuestWorldCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(
        ChangeSessionGuestWorldCommand command, CancellationToken cancellationToken)
    {
        var session = await sessions.LoadLiveAsync(command.SessionId, cancellationToken);
        var campaign = await access.AuthorizeEditAsync(session, policy, cancellationToken);

        if (command.WorldId is { } worldId)
        {
            await EnsureGuestAsync(worldId, campaign.WorldId, cancellationToken);
        }

        session.ChangeGuestWorld(command.WorldId, clock.GetCurrentInstant());
        await sessions.UpdateAsync(session, cancellationToken);

        return await responses.CreateAsync(session, campaign, cancellationToken);
    }

    private async Task EnsureGuestAsync(WorldId worldId, WorldId homeWorldId, CancellationToken cancellationToken)
    {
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
