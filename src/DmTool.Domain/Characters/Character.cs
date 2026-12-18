using DmTool.Domain.Campaigns;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Characters;

public sealed class Character : Entity<CharacterId>
{
    public const int NameMaxLength = 120;
    public const int StateMaxLength = 200_000;

    public Character(
        CharacterId id,
        CampaignId campaignId,
        UserId ownerId,
        RuleSystemId ruleSystemId,
        string? name,
        string? state,
        WorkflowDraft? draft,
        Instant createdAt,
        Instant? updatedAt,
        Instant? deletedAt,
        long? version = null)
    {
        Id = id;
        CampaignId = campaignId;
        OwnerId = ownerId;
        RuleSystemId = ruleSystemId;
        Name = name;
        State = state;
        Draft = draft;
        CreatedAt = createdAt;
        UpdatedAt = updatedAt;
        DeletedAt = deletedAt;
        Version = version;
    }

    public CampaignId CampaignId { get; }

    public UserId OwnerId { get; }

    public RuleSystemId RuleSystemId { get; }

    public string? Name { get; private set; }

    public string? State { get; private set; }

    public WorkflowDraft? Draft { get; private set; }

    public CharacterStatus Status => State is null ? CharacterStatus.Draft : CharacterStatus.Ready;

    public Instant CreatedAt { get; }

    public Instant? UpdatedAt { get; private set; }

    public Instant? DeletedAt { get; private set; }

    public long? Version { get; private set; }

    public bool IsDeleted => DeletedAt is not null;

    public static Character Start(
        CampaignId campaignId,
        UserId ownerId,
        RuleSystemId ruleSystemId,
        string workflowId,
        string stepId,
        string state,
        Instant now) =>
        new(
            CharacterId.New(),
            campaignId,
            ownerId,
            ruleSystemId,
            name: null,
            state: null,
            new WorkflowDraft(workflowId, stepId, RequireState(state), now),
            now,
            updatedAt: null,
            deletedAt: null);

    public void SaveDraft(string stepId, string state, string? name, Instant now)
    {
        EnsureNotDeleted();

        Draft = RequireDraft() with { StepId = stepId, State = RequireState(state), UpdatedAt = now };
        Name = Text.Optional(name, NameMaxLength, "name of a character");
        UpdatedAt = now;
    }

    public void StartWorkflow(string workflowId, string stepId, string state, Instant now)
    {
        EnsureNotDeleted();

        if (Draft is not null)
        {
            throw new DomainException("Finish the open workflow of this character first.");
        }

        RequireFinishedState();

        Draft = new WorkflowDraft(workflowId, stepId, RequireState(state), now);
        UpdatedAt = now;
    }

    public void CompleteWorkflow(Instant now)
    {
        EnsureNotDeleted();

        var draft = RequireDraft();
        Name = Text.Required(Name, NameMaxLength, "name of a character");
        State = draft.State;
        Draft = null;
        UpdatedAt = now;
    }

    public void Delete(Instant now)
    {
        EnsureNotDeleted();

        DeletedAt = now;
        UpdatedAt = now;
    }

    public void Restore(Instant now)
    {
        if (!IsDeleted)
        {
            return;
        }

        DeletedAt = null;
        UpdatedAt = now;
    }

    public WorkflowDraft RequireDraft() => Draft ?? throw new DomainException("This character has no open workflow.");

    public string RequireFinishedState() => State ?? throw new DomainException("Finish creating this character first.");

    public void MarkSaved(long version) => Version = version;

    private static string RequireState(string state) => Text.Required(state, StateMaxLength, "state of a character");

    private void EnsureNotDeleted()
    {
        if (IsDeleted)
        {
            throw new DomainException("The character has been deleted.");
        }
    }
}
