using DmTool.Application.Campaigns;
using DmTool.Application.Migrations;
using DmTool.Application.RuleSystems;
using DmTool.Domain.Articles;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using Riok.Mapperly.Abstractions;

namespace DmTool.Application.Characters;

[Mapper]
internal static partial class CharacterMapper
{
    [MapperIgnoreSource(nameof(Character.Version))]
    [MapperIgnoreSource(nameof(Character.DeletedAt))]
    [MapperIgnoreSource(nameof(Character.IsDeleted))]
    [MapperIgnoreSource(nameof(Character.OpenAssignment))]
    [MapperIgnoreSource(nameof(Character.CampaignId))]
    [MapperIgnoreSource(nameof(Character.CreatedForCampaignId))]
    [MapperIgnoreSource(nameof(Character.CanChangeOwner))]
    [MapperIgnoreSource(nameof(Character.IsShownToTheParty))]
    [MapperIgnoreSource(nameof(Character.WorkflowBase))]
    [MapperIgnoreSource(nameof(Character.CompanionArticleId))]
    [MapperIgnoreSource(nameof(Character.Assignments))]
    [MapperIgnoreSource(nameof(Character.Origin))]
    [MapperIgnoreSource(nameof(Character.RefusedMigrations))]
    [MapperIgnoreSource(nameof(Character.RecordedAdditions))]
    [MapperIgnoreSource(nameof(Character.RemovedAdditions))]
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
        bool viewerCanChangeOwner,
        IReadOnlyList<RuleOptionResponse> ruleOptions,
        CharacterAdditionAccess viewerAdditionAccess,
        Guid? companionArticleId,
        bool viewerCanMakeNpc,
        bool viewerIsGameMaster);

    [MapperIgnoreSource(nameof(CharacterCalculation.ContentPacks))]
    [MapperIgnoreSource(nameof(CharacterCalculation.UsedEntries))]
    [MapProperty(nameof(CharacterCalculation.IsMarkedOutdated), nameof(CharacterCalculationResponse.IsOutOfDate))]
    private static partial CharacterCalculationResponse MapCalculation(CharacterCalculation calculation);

    private static WorkflowDraftResponse? MapDraft(WorkflowDraft? draft) =>
        draft is null
            ? null
            : new WorkflowDraftResponse(
                draft.WorkflowId,
                draft.StepId,
                draft.State,
                draft.UpdatedAt,
                Kept: null,
                PreviousLevel: draft.CreationLevels.Passed is [.., var last] ? last.State : null);

    [MapperIgnoreSource(nameof(CharacterAddition.Id))]
    private static partial CharacterAdditionResponse MapAddition(CharacterAddition addition);

    private static string MapEntryId(CompendiumEntryId id) => id.Value;

    private static string MapVersion(PluginVersion version) => version.Value;

    private static MigrationHoldResponse? MapHold(MigrationHold? hold) => MigrationHoldResponse.From(hold);

    private static CharacterImagesResponse MapImages(CharacterImages images) =>
        new(images.AvatarImageId?.Value, images.CoverImageId?.Value);

    private static Guid MapArticleId(ArticleId id) => id.Value;

    private static Guid MapCharacterId(CharacterId id) => id.Value;

    private static Guid MapUserId(UserId id) => id.Value;

    private static string MapRuleSystemId(RuleSystemId id) => id.Value;
}
