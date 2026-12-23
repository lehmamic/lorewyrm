using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Appearances;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Worlds.Commands.ChangeWorldAppearance;

public sealed class ChangeWorldAppearanceCommandHandler(
    IWorldRepository worlds,
    IAuthorizationPolicy policy,
    CoverImages coverImages,
    WorldResponses responses,
    IClock clock)
    : ICommandHandler<ChangeWorldAppearanceCommand, WorldResponse>
{
    public async ValueTask<WorldResponse> Handle(
        ChangeWorldAppearanceCommand command, CancellationToken cancellationToken)
    {
        var world = await worlds.LoadLiveAsync(command.WorldId, cancellationToken);
        policy.EnsureCan(world.Members, WorldPermission.EditContent);

        var appearance = await coverImages.ToAppearanceAsync(command.Appearance, world.Appearance, cancellationToken);
        world.ChangeAppearance(appearance, clock.GetCurrentInstant());
        await worlds.UpdateAsync(world, cancellationToken);

        return await responses.CreateAsync(world, cancellationToken);
    }
}
