using DmTool.Domain.Campaigns;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Characters;

public sealed class Character : Entity<CharacterId>
{
    public const int NameMaxLength = 120;
    public const int StateMaxLength = 200_000;

    public static readonly Duration ReopenPeriod = Duration.FromMinutes(5);

    private readonly List<CampaignAssignment> _assignments;

    public Character(
        CharacterId id,
        UserId? ownerId,
        RuleSystemId ruleSystemId,
        string? name,
        CharacterStatus status,
        string? state,
        WorkflowDraft? draft,
        IEnumerable<CampaignAssignment> assignments,
        CharacterOrigin? origin,
        CampaignId? createdForCampaignId,
        Instant createdAt,
        Instant? updatedAt,
        Instant? deletedAt,
        long? version = null,
        IReadOnlyList<string>? aliases = null)
    {
        Id = id;
        OwnerId = ownerId;
        RuleSystemId = ruleSystemId;
        Name = name;
        Status = status;
        State = state;
        Draft = draft;
        _assignments = [.. assignments];
        Origin = origin;
        CreatedForCampaignId = createdForCampaignId;
        CreatedAt = createdAt;
        UpdatedAt = updatedAt;
        DeletedAt = deletedAt;
        Version = version;
        Aliases = aliases ?? [];
    }

    public UserId? OwnerId { get; private set; }

    public RuleSystemId RuleSystemId { get; }

    public string? Name { get; private set; }

    public IReadOnlyList<string> Aliases { get; private set; }

    public CharacterStatus Status { get; private set; }

    public string? State { get; private set; }

    public WorkflowDraft? Draft { get; private set; }

    public IReadOnlyList<CampaignAssignment> Assignments => _assignments;

    public CampaignId? CampaignId => _assignments.Find(assignment => assignment.IsOpen)?.CampaignId;

    public CharacterOrigin? Origin { get; }

    public CampaignId? CreatedForCampaignId { get; private set; }

    public bool CanChangeOwner => CampaignId is { } campaign && CreatedForCampaignId == campaign;

    public Instant CreatedAt { get; }

    public Instant? UpdatedAt { get; private set; }

    public Instant? DeletedAt { get; private set; }

    public long? Version { get; private set; }

    public bool IsDeleted => DeletedAt is not null;

    public static Character Start(
        CampaignId? campaignId,
        UserId ownerId,
        RuleSystemId ruleSystemId,
        string workflowId,
        string stepId,
        string state,
        Instant now) =>
        StartDraft(campaignId, ownerId, createdForCampaignId: null, ruleSystemId, workflowId, stepId, state, now);

    public static Character StartForCampaign(
        CampaignId campaignId,
        UserId? ownerId,
        RuleSystemId ruleSystemId,
        string workflowId,
        string stepId,
        string state,
        Instant now) =>
        StartDraft(campaignId, ownerId, campaignId, ruleSystemId, workflowId, stepId, state, now);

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
        EnsureNotDeadOrRetired();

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
        Status = Status == CharacterStatus.Draft ? CharacterStatus.Active : Status;
        UpdatedAt = now;
    }

    public void ChangeStatus(CharacterStatus status, Instant now)
    {
        EnsureNotDeleted();
        RequireFinishedState();

        if (status == CharacterStatus.Draft || !Enum.IsDefined(status))
        {
            throw new DomainException("A finished character is active, dead or retired.");
        }

        Status = status;
        UpdatedAt = now;
    }

    public void ChangeAliases(IEnumerable<string?> aliases, Instant now)
    {
        EnsureNotDeleted();

        Aliases = Domain.Aliases.Normalize(aliases, NameMaxLength, "alias of a character");
        UpdatedAt = now;
    }

    public void AssignTo(CampaignId campaignId, RuleSystemId ruleSystemId, Instant now)
    {
        EnsureNotDeleted();
        EnsureHasOwner();
        EnsureSameRuleSystem(ruleSystemId);

        if (CampaignId == campaignId)
        {
            return;
        }

        if (CanReopen(campaignId, now))
        {
            _assignments[^1] = _assignments[^1] with { EndedAt = null };
        }
        else
        {
            EnsureNotDeadOrRetired();
            EndAssignment(now);
            _assignments.Add(new CampaignAssignment(campaignId, now, EndedAt: null));
        }

        if (CreatedForCampaignId != campaignId)
        {
            CreatedForCampaignId = null;
        }

        UpdatedAt = now;
    }

    public void LeaveCampaign(Instant now)
    {
        EnsureNotDeleted();
        EnsureHasOwner();
        RequireCampaign();

        EndAssignment(now);
        UpdatedAt = now;
    }

    public void ChangeOwner(UserId? ownerId, Instant now)
    {
        EnsureNotDeleted();

        if (!CanChangeOwner)
        {
            throw new DomainException("Only a character that was created for this campaign can be given to somebody else.");
        }

        OwnerId = ownerId;
        UpdatedAt = now;
    }

    public Character TransferTo(CampaignId campaignId, RuleSystemId ruleSystemId, Instant now)
    {
        EnsureNotDeleted();

        var state = RequireFinishedState();
        var current = RequireCampaign();
        EnsureSameRuleSystem(ruleSystemId);

        if (current == campaignId)
        {
            throw new DomainException("The character already plays in this campaign.");
        }

        return new Character(
            CharacterId.New(),
            OwnerId,
            RuleSystemId,
            Name,
            CharacterStatus.Active,
            state,
            draft: null,
            [new CampaignAssignment(campaignId, now, EndedAt: null)],
            new CharacterOrigin(Id, current, now),
            OwnerId is null ? campaignId : null,
            now,
            updatedAt: null,
            deletedAt: null,
            aliases: Aliases);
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

    private static Character StartDraft(
        CampaignId? campaignId,
        UserId? ownerId,
        CampaignId? createdForCampaignId,
        RuleSystemId ruleSystemId,
        string workflowId,
        string stepId,
        string state,
        Instant now) =>
        new(
            CharacterId.New(),
            ownerId,
            ruleSystemId,
            name: null,
            CharacterStatus.Draft,
            state: null,
            new WorkflowDraft(workflowId, stepId, RequireState(state), now),
            campaignId is { } campaign ? [new CampaignAssignment(campaign, now, EndedAt: null)] : [],
            origin: null,
            createdForCampaignId,
            now,
            updatedAt: null,
            deletedAt: null);

    private static string RequireState(string state) => Text.Required(state, StateMaxLength, "state of a character");

    private bool CanReopen(CampaignId campaignId, Instant now) =>
        CampaignId is null
        && _assignments.Count > 0
        && _assignments[^1] is { EndedAt: { } endedAt } last
        && last.CampaignId == campaignId
        && now - endedAt <= ReopenPeriod;

    private void EndAssignment(Instant now)
    {
        var open = _assignments.FindIndex(assignment => assignment.IsOpen);
        if (open >= 0)
        {
            _assignments[open] = _assignments[open] with { EndedAt = now };
        }
    }

    private CampaignId RequireCampaign() =>
        CampaignId ?? throw new DomainException("The character does not play in a campaign.");

    private void EnsureHasOwner()
    {
        if (OwnerId is null)
        {
            throw new DomainException("A character without a player belongs to its campaign. Give it to a player first.");
        }
    }

    private void EnsureSameRuleSystem(RuleSystemId ruleSystemId)
    {
        if (ruleSystemId != RuleSystemId)
        {
            throw new DomainException("The campaign uses another rule system than this character.");
        }
    }

    private void EnsureNotDeadOrRetired()
    {
        if (Status is CharacterStatus.Dead or CharacterStatus.Retired)
        {
            throw new DomainException("Set this character to active first.");
        }
    }

    private void EnsureNotDeleted()
    {
        if (IsDeleted)
        {
            throw new DomainException("The character has been deleted.");
        }
    }
}
