using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Worlds.Commands.CreateWorld;

[AllowWithoutResourceAuthorization("The world belongs to the caller, who creates it.")]
public sealed class CreateWorldCommandHandler(IWorldRepository worlds, WorldDrafts drafts, WorldResponses responses)
    : ICommandHandler<CreateWorldCommand, WorldResponse>
{
    public async ValueTask<WorldResponse> Handle(CreateWorldCommand command, CancellationToken cancellationToken)
    {
        var (world, isNew) = await drafts.CreateAsync(command.Draft, cancellationToken);

        if (isNew)
        {
            await worlds.AddAsync(world, cancellationToken);
        }

        return await responses.CreateAsync(world, cancellationToken);
    }
}
