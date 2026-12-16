using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Worlds;

namespace DmTool.Application.Worlds;

internal static class WorldLoading
{
    public static async Task<World> LoadLiveAsync(
        this IWorldRepository worlds, WorldId id, CancellationToken cancellationToken) =>
        await worlds.FindByIdAsync(id, cancellationToken) is { IsDeleted: false } world
            ? world
            : throw new ResourceNotFoundException("world");

    public static async Task<World> LoadAsync(
        this IWorldRepository worlds, WorldId id, CancellationToken cancellationToken) =>
        await worlds.FindByIdAsync(id, cancellationToken) ?? throw new ResourceNotFoundException("world");
}
