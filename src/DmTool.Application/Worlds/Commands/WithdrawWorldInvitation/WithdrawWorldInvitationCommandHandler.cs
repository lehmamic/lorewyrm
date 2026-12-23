using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Worlds.Commands.WithdrawWorldInvitation;

public sealed class WithdrawWorldInvitationCommandHandler(
    IWorldRepository worlds,
    IAuthorizationPolicy policy,
    WorldResponses responses,
    IClock clock)
    : ICommandHandler<WithdrawWorldInvitationCommand, WorldResponse>
{
    public async ValueTask<WorldResponse> Handle(WithdrawWorldInvitationCommand command, CancellationToken cancellationToken)
    {
        var world = await worlds.LoadLiveAsync(command.WorldId, cancellationToken);
        policy.EnsureCan(world.Members, WorldPermission.ManageMembers);

        world.WithdrawInvitation(command.InvitationId, clock.GetCurrentInstant());
        await worlds.UpdateAsync(world, cancellationToken);

        return await responses.CreateAsync(world, cancellationToken);
    }
}
