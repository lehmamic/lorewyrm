using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.RuleSystems;
using Riok.Mapperly.Abstractions;

namespace DmTool.Application.Characters;

[Mapper]
internal static partial class CharacterMapper
{
    [MapperIgnoreSource(nameof(Character.OwnerId))]
    [MapperIgnoreSource(nameof(Character.Version))]
    [MapperIgnoreSource(nameof(Character.DeletedAt))]
    [MapperIgnoreSource(nameof(Character.IsDeleted))]
    public static partial CharacterResponse ToResponse(this Character character, bool viewerCanEdit);

    private static Guid MapCharacterId(CharacterId id) => id.Value;

    private static Guid MapCampaignId(CampaignId id) => id.Value;

    private static string MapRuleSystemId(RuleSystemId id) => id.Value;
}
