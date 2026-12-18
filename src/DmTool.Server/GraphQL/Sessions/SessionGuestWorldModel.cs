using DmTool.Application.Sessions;
using DmTool.Domain.Worlds;

namespace DmTool.Server.GraphQL.Sessions;

[GraphQLName("SessionGuestWorld")]
public sealed record SessionGuestWorldModel([property: ID("World")] WorldId WorldId, string Name, bool ViewerCanView)
{
    public static SessionGuestWorldModel From(SessionGuestWorldResponse world) =>
        new(Domain.Worlds.WorldId.From(world.Id), world.Name, world.ViewerCanView);
}
