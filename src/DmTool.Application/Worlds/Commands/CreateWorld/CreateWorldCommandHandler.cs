using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Worlds.Commands.CreateWorld;

public sealed class CreateWorldCommandHandler(IWorldRepository worlds, IAuthorizationPolicy policy, WorldDrafts drafts)
    : ICommandHandler<CreateWorldCommand, WorldResponse>
{
    public async ValueTask<WorldResponse> Handle(CreateWorldCommand command, CancellationToken cancellationToken)
    {
        var (world, isNew) = await drafts.CreateAsync(command.Draft, cancellationToken);

        if (isNew)
        {
            await worlds.AddAsync(world, cancellationToken);
        }

        return world.ToResponse(policy);
    }
}
