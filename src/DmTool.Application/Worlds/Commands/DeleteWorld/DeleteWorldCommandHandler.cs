using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain;
using DmTool.Domain.Authorization;
using DmTool.Domain.Worlds;
using Mediator;
using NodaTime;

namespace DmTool.Application.Worlds.Commands.DeleteWorld;

public sealed class DeleteWorldCommandHandler(
    IWorldRepository worlds,
    ICampaignRepository campaigns,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<DeleteWorldCommand, WorldId>
{
    public async ValueTask<WorldId> Handle(DeleteWorldCommand command, CancellationToken cancellationToken)
    {
        var world = await worlds.LoadLiveAsync(command.WorldId, cancellationToken);
        policy.EnsureCan(world.Members, WorldPermission.Delete);

        if (await campaigns.CountByWorldAsync(world.Id, cancellationToken) > 0)
        {
            throw new DomainException("Move or delete its campaigns first.");
        }

        world.Delete(clock.GetCurrentInstant());
        await worlds.UpdateAsync(world, cancellationToken);

        return world.Id;
    }
}
