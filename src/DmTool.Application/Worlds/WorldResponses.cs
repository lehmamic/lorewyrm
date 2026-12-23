using DmTool.Application.Authorization;
using DmTool.Application.RuleSystems;
using DmTool.Domain.Worlds;

namespace DmTool.Application.Worlds;

public sealed class WorldResponses(RuleSystemDirectory ruleSystems, IAuthorizationPolicy policy)
{
    public async Task<WorldResponse> CreateAsync(World world, CancellationToken cancellationToken) =>
        world.ToResponse(await ruleSystems.LoadAsync(cancellationToken), policy);

    public async Task<IReadOnlyList<WorldResponse>> CreateAsync(
        IReadOnlyList<World> worlds, CancellationToken cancellationToken)
    {
        var systems = await ruleSystems.LoadAsync(cancellationToken);

        return
        [
            .. worlds
                .OrderBy(world => world.Name, StringComparer.CurrentCultureIgnoreCase)
                .Select(world => world.ToResponse(systems, policy)),
        ];
    }
}
