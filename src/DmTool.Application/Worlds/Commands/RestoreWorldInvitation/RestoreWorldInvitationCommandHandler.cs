using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Worlds.Commands.RestoreWorldInvitation;

public sealed class RestoreWorldInvitationCommandHandler(
    IWorldRepository worlds,
    IAuthorizationPolicy policy,
    WorldResponses responses,
    IClock clock)
    : ICommandHandler<RestoreWorldInvitationCommand, WorldResponse>
{
    public async ValueTask<WorldResponse> Handle(RestoreWorldInvitationCommand command, CancellationToken cancellationToken)
    {
        var world = await worlds.LoadLiveAsync(command.WorldId, cancellationToken);
        policy.EnsureCan(world.Members, WorldPermission.ManageMembers);

        world.RestoreInvitation(command.InvitationId, clock.GetCurrentInstant());
        await worlds.UpdateAsync(world, cancellationToken);

        return await responses.CreateAsync(world, cancellationToken);
    }
}
