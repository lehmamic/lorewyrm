using DmTool.Application.Worlds;
using DmTool.Domain.Worlds;
using DmTool.Server.GraphQL.Appearances;

namespace DmTool.Server.GraphQL.Worlds;

[GraphQLName("WorldSummary")]
public sealed record WorldSummaryModel(
    [property: ID("World")] WorldId WorldId,
    string Name,
    WorldKind Kind,
    AppearanceModel Appearance,
    bool ViewerCanView)
{
    public static WorldSummaryModel From(WorldSummaryResponse world) =>
        new(
            WorldId.From(world.Id),
            world.Name,
            world.Kind,
            AppearanceModel.From(world.Appearance),
            world.ViewerCanView);
}
