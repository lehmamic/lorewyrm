using DmTool.Application.RuleSystems;
using DmTool.Domain.Articles;
using DmTool.Domain.Characters;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using Riok.Mapperly.Abstractions;

namespace DmTool.Application.Characters;

[Mapper]
internal static partial class CharacterMapper
{
    [MapperIgnoreSource(nameof(Character.Version))]
    [MapperIgnoreSource(nameof(Character.StateVersion))]
    [MapperIgnoreSource(nameof(Character.DeletedAt))]
    [MapperIgnoreSource(nameof(Character.IsDeleted))]
    [MapperIgnoreSource(nameof(Character.CampaignId))]
    [MapperIgnoreSource(nameof(Character.CreatedForCampaignId))]
    [MapperIgnoreSource(nameof(Character.CanChangeOwner))]
    [MapperIgnoreSource(nameof(Character.Assignments))]
    [MapperIgnoreSource(nameof(Character.Origin))]
    [MapProperty(nameof(Character.RuleSystemId), nameof(CharacterResponse.RuleSystemId))]
    public static partial CharacterResponse ToResponse(
        this Character character,
        RuleSystemResponse ruleSystem,
        int level,
        string? ownerName,
        CharacterCampaignResponse? currentCampaign,
        IReadOnlyList<CampaignAssignmentResponse> assignments,
        CharacterOriginResponse? origin,
        bool viewerCanEdit,
        bool viewerIsOwner,
        bool viewerCanChangeOwner);

    [MapperIgnoreSource(nameof(CharacterCalculation.ContentPacks))]
    [MapperIgnoreSource(nameof(CharacterCalculation.UsedEntries))]
    private static partial CharacterCalculationResponse MapCalculation(CharacterCalculation calculation);

    private static Guid MapArticleId(ArticleId id) => id.Value;

    private static Guid MapCharacterId(CharacterId id) => id.Value;

    private static Guid MapUserId(UserId id) => id.Value;

    private static string MapRuleSystemId(RuleSystemId id) => id.Value;
}
