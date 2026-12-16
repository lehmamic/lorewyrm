using DmTool.Application.Worlds;
using DmTool.Domain.Authorization;
using DmTool.Domain.Worlds;
using DmTool.Server.GraphQL.Appearances;
using DmTool.Server.GraphQL.RuleSystems;
using NodaTime;

namespace DmTool.Server.GraphQL.Worlds;

[GraphQLName("World")]
public sealed record WorldModel(
    WorldId Id,
    string Name,
    WorldKind Kind,
    RuleSystemModel? RuleSystem,
    string? SettingName,
    string? Description,
    string? SettingNotes,
    AppearanceModel Appearance,
    WorldRole? ViewerRole,
    bool ViewerCanEdit,
    bool ViewerCanDelete,
    Instant CreatedAt,
    Instant? UpdatedAt)
{
    public static WorldModel From(WorldResponse world) =>
        new(
            WorldId.From(world.Id),
            world.Name,
            world.Kind,
            world.RuleSystem is { } system ? RuleSystemModel.From(system) : null,
            world.SettingName,
            world.Description,
            world.SettingNotes,
            AppearanceModel.From(world.Appearance),
            world.ViewerRole,
            world.ViewerCanEdit,
            world.ViewerCanDelete,
            world.CreatedAt,
            world.UpdatedAt);
}
