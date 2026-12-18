using DmTool.Application.Appearances;
using DmTool.Application.Authorization;
using DmTool.Application.RuleSystems;
using DmTool.Domain.Appearances;
using DmTool.Domain.Authorization;
using DmTool.Domain.Images;
using DmTool.Domain.Worlds;
using Riok.Mapperly.Abstractions;

namespace DmTool.Application.Worlds;

[Mapper]
internal static partial class WorldMapper
{
    public static WorldResponse ToResponse(this World world, IAuthorizationPolicy policy) =>
        world.ToResponse(
            policy.RoleIn(world.Members),
            policy.Can(world.Members, WorldPermission.EditContent),
            policy.Can(world.Members, WorldPermission.Delete));

    [MapperIgnoreSource(nameof(World.Members))]
    [MapperIgnoreSource(nameof(World.Invitations))]
    [MapperIgnoreSource(nameof(World.RemovedContributors))]
    [MapperIgnoreSource(nameof(World.DeletedAt))]
    [MapperIgnoreSource(nameof(World.IsDeleted))]
    [MapperIgnoreSource(nameof(World.Version))]
    [MapProperty(nameof(World.Setting), nameof(WorldResponse.RuleSystem), Use = nameof(MapSettingRuleSystem))]
    [MapProperty([nameof(World.Setting), nameof(OfficialSetting.Name)], nameof(WorldResponse.SettingName))]
    public static partial WorldResponse ToResponse(
        this World world, WorldRole? viewerRole, bool viewerCanEdit, bool viewerCanDelete);

    [MapperIgnoreSource(nameof(World.Members))]
    [MapperIgnoreSource(nameof(World.Invitations))]
    [MapperIgnoreSource(nameof(World.RemovedContributors))]
    [MapperIgnoreSource(nameof(World.DeletedAt))]
    [MapperIgnoreSource(nameof(World.IsDeleted))]
    [MapperIgnoreSource(nameof(World.Version))]
    [MapperIgnoreSource(nameof(World.Setting))]
    [MapperIgnoreSource(nameof(World.Description))]
    [MapperIgnoreSource(nameof(World.SettingNotes))]
    [MapperIgnoreSource(nameof(World.CreatedAt))]
    [MapperIgnoreSource(nameof(World.UpdatedAt))]
    public static partial WorldSummaryResponse ToSummary(this World world, bool viewerCanView);

    public static partial AppearanceResponse ToResponse(this Appearance appearance);

    private static RuleSystemResponse? MapSettingRuleSystem(OfficialSetting? setting) =>
        setting?.RuleSystemId.ToResponse();

    private static Guid MapWorldId(WorldId id) => id.Value;

    private static Guid MapImageId(ImageId id) => id.Value;
}
