using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Characters;

internal sealed record CharacterDocument(
    CharacterId Id,
    CampaignId CampaignId,
    UserId OwnerId,
    string RuleSystemId,
    string? Name,
    string? State,
    WorkflowDraftDocument? Draft,
    Instant CreatedAt,
    Instant? UpdatedAt,
    Instant? DeletedAt,
    long? Version = null)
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
            character.Version);

    public Character ToCharacter() =>
        new(
            Id,
            CampaignId,
            OwnerId,
            Domain.RuleSystems.RuleSystemId.From(RuleSystemId),
            Name,
            State,
            Draft is { } draft ? new WorkflowDraft(draft.WorkflowId, draft.StepId, draft.State, draft.UpdatedAt) : null,
            CreatedAt,
            UpdatedAt,
            DeletedAt,
            Version);
}
