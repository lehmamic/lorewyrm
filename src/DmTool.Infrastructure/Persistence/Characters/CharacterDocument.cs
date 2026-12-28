using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Images;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.Users;
using DmTool.Infrastructure.Persistence.Migrations;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Characters;

internal sealed record CharacterDocument(
    CharacterId Id,
    CampaignId? CampaignId,
    UserId? OwnerId,
    string RuleSystemId,
    string? Name,
    string? State,
    WorkflowDraftDocument? Draft,
    Instant CreatedAt,
    Instant? UpdatedAt,
    Instant? DeletedAt,
    long? Version = null,
    CharacterStatus? Status = null,
    IReadOnlyList<CampaignAssignmentDocument>? Assignments = null,
    CharacterOriginDocument? Origin = null,
    CampaignId? CreatedForCampaignId = null,
    string? Play = null,
    CharacterCalculationDocument? Calculation = null,
    ArticleId? NpcArticleId = null,
    IReadOnlyList<string>? Aliases = null,
    string? StateVersion = null,
    MigrationHoldDocument? MigrationHold = null,
    IReadOnlyList<MigrationHoldDocument>? RefusedMigrations = null,
    ImageId? AvatarImageId = null,
    ImageId? CoverImageId = null,
    IReadOnlyList<CharacterAdditionDocument>? Additions = null,
    IReadOnlyList<RemovedCharacterAdditionDocument>? RemovedAdditions = null,
    ArticleId? CompanionArticleId = null,
    Instant? NpcReturnRequestedAt = null)
{
    public const string CollectionName = "characters";

    public static CharacterDocument From(Character character) =>
        new(
            character.Id,
            character.CampaignId,
            character.OwnerId,
            character.RuleSystemId.Value,
            character.Name,
            character.State,
            character.Draft is { } draft
                ? new WorkflowDraftDocument(draft.WorkflowId, draft.StepId, draft.State, draft.UpdatedAt)
                : null,
            character.CreatedAt,
            character.UpdatedAt,
            character.DeletedAt,
            character.Version,
            character.Status,
            [.. character.Assignments.Select(CampaignAssignmentDocument.From)],
            character.Origin is { } origin ? CharacterOriginDocument.From(origin) : null,
            character.CreatedForCampaignId,
            character.Play,
            character.Calculation is { } calculation ? CharacterCalculationDocument.From(calculation) : null,
            character.NpcArticleId,
            character.Aliases,
            character.StateVersion.Value,
            MigrationHoldDocument.From(character.MigrationHold),
            [.. character.RefusedMigrations.All.Select(hold => MigrationHoldDocument.From(hold)!)],
            character.Images.AvatarImageId,
            character.Images.CoverImageId,
            CharacterAdditionDocument.FromList(character.RecordedAdditions),
            RemovedCharacterAdditionDocument.FromList(character.RemovedAdditions),
            character.CompanionArticleId,
            character.NpcReturnRequestedAt);

    public Character ToCharacter() =>
        new(
            Id,
            OwnerId,
            Domain.RuleSystems.RuleSystemId.From(RuleSystemId),
            Name,
            Status ?? (State is null ? CharacterStatus.Draft : CharacterStatus.Active),
            State,
            Draft is { } draft ? new WorkflowDraft(draft.WorkflowId, draft.StepId, draft.State, draft.UpdatedAt) : null,
            PluginVersion.From(StateVersion ?? Calculation?.PluginVersion ?? FormerStateVersion.Value),
            Assignments?.Select(assignment => assignment.ToAssignment()) ?? AssignmentsBeforeHistory(),
            Origin?.ToOrigin(),
            CreatedForCampaignId,
            CreatedAt,
            UpdatedAt,
            DeletedAt,
            Version,
            Play,
            Calculation?.ToCalculation(),
            NpcArticleId,
            Aliases,
            MigrationHold?.ToHold(),
            RefusedMigrations?.Select(hold => hold.ToHold()),
            new CharacterImages(AvatarImageId, CoverImageId),
            Additions?.Select(addition => addition.ToAddition()),
            RemovedAdditions?.Select(removed => removed.ToRemovedAddition()),
            CompanionArticleId,
            NpcReturnRequestedAt);

    private IEnumerable<CampaignAssignment> AssignmentsBeforeHistory() =>
        CampaignId is { } campaign ? [new CampaignAssignment(campaign, CreatedAt, EndedAt: null)] : [];
}
