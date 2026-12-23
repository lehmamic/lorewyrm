using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Worlds.Commands.RestoreWorld;

public sealed class RestoreWorldCommandHandler(
    IWorldRepository worlds,
    IAuthorizationPolicy policy,
    WorldResponses responses,
    IClock clock)
    : ICommandHandler<RestoreWorldCommand, WorldResponse>
{
    public async ValueTask<WorldResponse> Handle(RestoreWorldCommand command, CancellationToken cancellationToken)
    {
        var world = await worlds.LoadAsync(command.WorldId, cancellationToken);
        policy.EnsureCan(world.Members, WorldPermission.Delete);

        world.Restore(clock.GetCurrentInstant());
        await worlds.UpdateAsync(world, cancellationToken);

        return await responses.CreateAsync(world, cancellationToken);
    }
}
