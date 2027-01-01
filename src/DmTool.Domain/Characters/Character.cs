using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Characters;

public sealed class Character : Entity<CharacterId>, IReferencesEntries
{
    public const int NameMaxLength = 120;
    public const int StateMaxLength = 200_000;
    public const int PlayMaxLength = 200_000;

    public const int AdditionNoteMaxLength = 200;
    public const int MaxAdditions = 100;

    public static readonly Duration ReopenPeriod = Duration.FromMinutes(5);
    public static readonly Duration CalculationRetryPause = Duration.FromMinutes(1);

    private readonly List<CampaignAssignment> _assignments;

    public Character(
        CharacterId id,
        UserId? ownerId,
        RuleSystemId ruleSystemId,
        string? name,
        CharacterStatus status,
        string? state,
        WorkflowDraft? draft,
        PluginVersion stateVersion,
        IEnumerable<CampaignAssignment> assignments,
        CharacterOrigin? origin,
        CampaignId? createdForCampaignId,
        Instant createdAt,
        Instant? updatedAt,
        Instant? deletedAt,
        long? version = null,
        string? play = null,
        CharacterCalculation? calculation = null,
        ArticleId? npcArticleId = null,
        IReadOnlyList<string>? aliases = null,
        MigrationHold? migrationHold = null,
        IEnumerable<MigrationHold>? refusedMigrations = null,
        CharacterImages? images = null,
        IEnumerable<CharacterAddition>? additions = null,
        IEnumerable<RemovedCharacterAddition>? removedAdditions = null,
        ArticleId? companionArticleId = null,
        Instant? npcReturnRequestedAt = null,
        Instant? calculationFailedAt = null)
    {
        Id = id;
        OwnerId = ownerId;
        RuleSystemId = ruleSystemId;
        Name = name;
        Status = status;
        State = state;
        Draft = draft;
        StateVersion = stateVersion;
        _assignments = [.. assignments];
        Origin = origin;
        CreatedForCampaignId = createdForCampaignId;
        CreatedAt = createdAt;
        UpdatedAt = updatedAt;
        DeletedAt = deletedAt;
        Version = version;
        Play = play;
        Calculation = calculation;
        NpcArticleId = npcArticleId;
        Aliases = aliases ?? [];
        MigrationHold = migrationHold;
        RefusedMigrations = RefusedMigrations.Of(refusedMigrations, migrationHold);
        Images = images ?? CharacterImages.None;
        RecordedAdditions = [.. additions ?? []];
        RemovedAdditions = [.. removedAdditions ?? []];
        CompanionArticleId = companionArticleId;
        NpcReturnRequestedAt = npcReturnRequestedAt;
        CalculationFailedAt = calculationFailedAt;
    }

    public UserId? OwnerId { get; private set; }

    public RuleSystemId RuleSystemId { get; }

    public string? Name { get; private set; }

    public IReadOnlyList<string> Aliases { get; private set; }

    public CharacterImages Images { get; private set; }

    public CharacterStatus Status { get; private set; }

    public string? State { get; private set; }

    public WorkflowDraft? Draft { get; private set; }

    // What the open workflow starts from: the finished character, or the last finished level of a creation that starts higher
    public string? WorkflowBase => State ?? (Draft?.CreationLevels.Passed is [.., var last] ? last.State : null);

    public PluginVersion StateVersion { get; private set; }

    public MigrationHold? MigrationHold { get; private set; }

    public RefusedMigrations RefusedMigrations { get; }

    public string? Play { get; private set; }

    public CharacterCalculation? Calculation { get; private set; }

    public Instant? CalculationFailedAt { get; private set; }

    // Set while the character is an NPC. An older client takes every other character for one of the group.
    public ArticleId? NpcArticleId { get; private set; }

    // Set instead while the NPC accompanies the group.
    public ArticleId? CompanionArticleId { get; private set; }

    public bool IsCompanion => CompanionArticleId is not null;

    public Instant? NpcReturnRequestedAt { get; private set; }

    public bool IsShownToTheParty =>
        !IsDeleted
        && OwnerId is not null
        && NpcArticleId is null
        && State is not null
        && Status != CharacterStatus.Draft;

    public IReadOnlyList<CharacterAddition> Additions => [.. RecordedAdditions.DistinctBy(addition => addition.EntryId)];

    // Replaced ids can give two records one entry, and both stay so that the replacement can be taken back
    public IReadOnlyList<CharacterAddition> RecordedAdditions { get; private set; }

    public IReadOnlyList<RemovedCharacterAddition> RemovedAdditions { get; private set; }

    public IReadOnlyList<CampaignAssignment> Assignments => _assignments;

    public CampaignAssignment? OpenAssignment => _assignments.Find(assignment => assignment.IsOpen);

    public CampaignId? CampaignId => OpenAssignment?.CampaignId;

    public CharacterOrigin? Origin { get; }

    public CampaignId? CreatedForCampaignId { get; private set; }

    public bool CanChangeOwner =>
        NpcArticleId is null
        && !(IsCompanion && OwnerId is not null)
        && CampaignId is { } campaign
        && CreatedForCampaignId == campaign;

    public Instant CreatedAt { get; }

    public Instant? UpdatedAt { get; private set; }

    public Instant? DeletedAt { get; private set; }

    public long? Version { get; private set; }

    public bool IsDeleted => DeletedAt is not null;

    public bool PlaysIn(CampaignId campaignId) =>
        !IsDeleted && State is not null && Status != CharacterStatus.Draft && CampaignId == campaignId;

    public static Character Start(
        CampaignId? campaignId,
        UserId ownerId,
        RuleSystemId ruleSystemId,
        string workflowId,
        string stepId,
        string state,
        PluginVersion stateVersion,
        Instant now) =>
        StartDraft(campaignId, ownerId, createdForCampaignId: null, ruleSystemId, workflowId, stepId, state, stateVersion, now);

    public static Character StartForCampaign(
        CampaignId campaignId,
        UserId? ownerId,
        RuleSystemId ruleSystemId,
        string workflowId,
        string stepId,
        string state,
        PluginVersion stateVersion,
        Instant now) =>
        StartDraft(campaignId, ownerId, campaignId, ruleSystemId, workflowId, stepId, state, stateVersion, now);

    public static Character StartForNpc(
        ArticleId articleId,
        CampaignId campaignId,
        RuleSystemId ruleSystemId,
        string? name,
        string workflowId,
        string stepId,
        string state,
        PluginVersion stateVersion,
        Instant now) =>
        StartDraft(
            campaignId,
            ownerId: null,
            campaignId,
            ruleSystemId,
            workflowId,
            stepId,
            state,
            stateVersion,
            now,
            Text.Optional(name?[..Math.Min(name.Length, NameMaxLength)], NameMaxLength, "name of a character"),
            articleId);

    public void SaveDraft(string stepId, string state, string? name, Instant now)
    {
        EnsureNotDeleted();
        EnsureNotOnHold();

        Draft = RequireDraft() with { StepId = stepId, State = RequireState(state), UpdatedAt = now };
        if (Status == CharacterStatus.Draft)
        {
            Name = Text.Optional(name, NameMaxLength, "name of a character");
        }

        UpdatedAt = now;
    }

    public void StartWorkflow(string workflowId, string stepId, string state, Instant now)
    {
        EnsureNotDeleted();
        EnsureNotOnHold();
        EnsureNoOpenWorkflow();
        RequireFinishedState();
        EnsureNotDeadOrRetired();

        Draft = new WorkflowDraft(workflowId, stepId, RequireState(state), now);
        UpdatedAt = now;
    }

    public void CompleteWorkflow(Instant now)
    {
        EnsureNotDeleted();
        EnsureNotOnHold();

        var draft = RequireDraft();
        Name = Text.Required(Name, NameMaxLength, "name of a character");
        State = draft.State;
        Draft = null;
        Status = Status == CharacterStatus.Draft ? CharacterStatus.Active : Status;
        UpdatedAt = now;
    }

    public void ContinueCreation(string workflowId, string stepId, string state, Instant now)
    {
        EnsureNotDeleted();
        EnsureNotOnHold();
        EnsureIsCreated();

        var draft = RequireDraft();
        Name = Text.Required(Name, NameMaxLength, "name of a character");
        var levels = draft.CreationLevels;
        Draft = new WorkflowDraft(
            workflowId,
            stepId,
            RequireState(state),
            now,
            new CreationLevels(
                [.. levels.Passed, new PassedLevel(draft.WorkflowId, draft.StepId, draft.State)],
                [.. levels.Waiting.SkipLast(1)]));
        UpdatedAt = now;
    }

    public void ReturnToPreviousLevel(Instant now)
    {
        EnsureNotDeleted();
        EnsureNotOnHold();
        EnsureIsCreated();

        var draft = RequireDraft();
        var levels = draft.CreationLevels;
        if (levels.Passed is not [.., var last])
        {
            throw new DomainException("The creation of this character is on its first level.");
        }

        Draft = new WorkflowDraft(
            last.WorkflowId,
            last.StepId,
            last.State,
            now,
            new CreationLevels(
                [.. levels.Passed.SkipLast(1)],
                [.. levels.Waiting, new WaitingLevel(draft.WorkflowId, draft.State, last.State)]));
        UpdatedAt = now;
    }

    public void EnsureChoicesCanChange()
    {
        EnsureNotDeleted();
        EnsureNotOnHold();
        RequireFinishedState();
        EnsureNoOpenWorkflow();
        EnsureNotDeadOrRetired();
    }

    public void ChangeChoices(string state, Instant now)
    {
        EnsureChoicesCanChange();

        State = RequireState(state);
        UpdatedAt = now;
    }

    public void ChangeDetails(string state, Instant now)
    {
        EnsureChoicesCanChange();

        State = RequireState(state);
        UpdatedAt = now;
    }

    public void DiscardWorkflow(Instant now)
    {
        EnsureNotDeleted();
        RequireDraft();
        if (State is null)
        {
            throw new DomainException(
                "The creation of this character is not finished, so there is no open change to discard. "
                + "Its draft is only dropped by deleting the character.");
        }

        Draft = null;
        UpdatedAt = now;
    }

    public void ChangePlay(string play, Instant now)
    {
        EnsureNotDeleted();
        RequireFinishedState();

        Play = Text.Required(play, PlayMaxLength, "play values of a character");
        UpdatedAt = now;
    }

    public void RecordCalculation(CharacterCalculation calculation)
    {
        EnsureNotDeleted();
        RequireFinishedState();

        Calculation = calculation;
        CalculationFailedAt = null;
    }

    public void RecordFailedCalculation(Instant now)
    {
        EnsureNotDeleted();
        RequireFinishedState();

        Calculation = Calculation?.AsOutdated();
        CalculationFailedAt = now;
    }

    public bool CanRepeatCalculation(Instant now) =>
        !IsDeleted
        && State is not null
        && MigrationHold is null
        && (CalculationFailedAt is not { } failedAt || now - failedAt >= CalculationRetryPause);

    public bool IsCalculationDue(Instant now, RulePlugin plugin, IReadOnlyCollection<ContentPack> installedPacks) =>
        CanRepeatCalculation(now) && Calculation?.IsOutdated(plugin, installedPacks) != false;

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

    public void Rename(string name, Instant now)
    {
        EnsureNotDeleted();

        Name = Text.Required(name, NameMaxLength, "name of a character");
        UpdatedAt = now;
    }

    public void ChangeImages(CharacterImages images, Instant now)
    {
        EnsureNotDeleted();

        Images = images;
        UpdatedAt = now;
    }

    public void AddAddition(CompendiumEntryId entryId, string? role, string? note, bool isFromGameMaster, Instant now)
    {
        EnsureCanAddAddition(entryId);

        var text = Text.Optional(note, AdditionNoteMaxLength, "note of an addition");
        RecordedAdditions =
        [
            .. RecordedAdditions,
            new CharacterAddition(CharacterAdditionId.New(), entryId, role, text, isFromGameMaster, now),
        ];
        UpdatedAt = now;
    }

    // A try that may fail is checked before it costs anything
    public void EnsureCanAddAddition(CompendiumEntryId entryId)
    {
        EnsureAdditionsCanChange();
        EnsureHasRoomFor(entryId);
    }

    public void RemoveAddition(CompendiumEntryId entryId, Instant now)
    {
        EnsureAdditionsCanChange();

        CharacterAddition[] kept = [.. RecordedAdditions.Where(addition => addition.EntryId != entryId)];
        if (kept.Length == RecordedAdditions.Count)
        {
            throw new DomainException("This character does not have this addition.");
        }

        RemovedAdditions =
        [
            .. RemovedAdditions.Where(removed => now - removed.RemovedAt <= ReopenPeriod),
            .. RecordedAdditions
                .Where(addition => addition.EntryId == entryId)
                .Select(addition => new RemovedCharacterAddition(addition, CampaignId, now)),
        ];
        RecordedAdditions = kept;
        UpdatedAt = now;
    }

    public void RestoreAddition(CompendiumEntryId entryId, Instant now)
    {
        EnsureAdditionsCanChange();

        var restored = FindRestorableAdditions(entryId, now);
        if (restored.Count == 0)
        {
            throw new DomainException("This addition can no longer be restored.");
        }

        EnsureHasRoomFor(entryId);

        RecordedAdditions =
        [
            .. RecordedAdditions
                .Concat(restored.Select(removed => removed.Addition))
                .OrderBy(addition => addition.AddedAt),
        ];
        RemovedAdditions = [.. RemovedAdditions.Except(restored)];
        UpdatedAt = now;
    }

    public IReadOnlyList<RemovedCharacterAddition> FindRestorableAdditions(CompendiumEntryId entryId, Instant now)
    {
        var last = RemovedAdditions.LastOrDefault(removed => removed.Addition.EntryId == entryId);

        return last is null || now - last.RemovedAt > ReopenPeriod || last.CampaignId != CampaignId
            ? []
            :
            [
                .. RemovedAdditions.Where(removed =>
                    removed.Addition.EntryId == entryId && removed.RemovedAt == last.RemovedAt),
            ];
    }

    public void AssignTo(CampaignId campaignId, RuleSystemId ruleSystemId, int ruleSystemMajor, Instant now)
    {
        EnsureNotDeleted();
        EnsureHasOwner();
        EnsureSameRuleSystem(ruleSystemId);

        if (CampaignId == campaignId)
        {
            return;
        }

        EnsureNoCompanion();
        EnsureMajorIsNotNewerThan(ruleSystemMajor);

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

        MigrationHold = HoldIn(ruleSystemMajor);

        UpdatedAt = now;
    }

    public void LeaveCampaign(Instant now)
    {
        EnsureNotDeleted();
        EnsureHasOwner();
        EnsureNoCompanion();
        RequireCampaign();

        EndAssignment(now);
        MigrationHold = HoldIn(StateVersion.MajorLine);
        UpdatedAt = now;
    }

    public void ChangeOwner(UserId? ownerId, Instant now)
    {
        EnsureNotDeleted();

        if (!CanChangeOwner)
        {
            throw new DomainException(IsCompanion
                ? "The character of an NPC changes its player only after it is an NPC again."
                : "Only a character that was created for this campaign can be given to somebody else.");
        }

        OwnerId = ownerId;
        UpdatedAt = now;
    }

    public void JoinGroup(UserId? ownerId, Instant now)
    {
        EnsureNotDeleted();
        RequireFinishedState();

        CompanionArticleId = NpcArticleId ?? throw new DomainException("Only the character of an NPC joins the group.");
        NpcArticleId = null;
        OwnerId = ownerId;
        UpdatedAt = now;
    }

    public void ReturnToNpc(UserId gameMasterId, Instant now)
    {
        EnsureCanReturnToNpc();

        if (OwnerId is { } owner && owner != gameMasterId)
        {
            NpcReturnRequestedAt ??= now;
        }
        else
        {
            BecomeNpc();
        }

        UpdatedAt = now;
    }

    public void AnswerNpcReturn(UserId playerId, bool agrees, Instant now)
    {
        EnsureCanReturnToNpc();

        if (OwnerId != playerId)
        {
            throw new DomainException("Only the player of this character answers.");
        }

        if (NpcReturnRequestedAt is null)
        {
            throw new DomainException("The game master no longer asks for this character.");
        }

        if (agrees)
        {
            BecomeNpc();
        }

        NpcReturnRequestedAt = null;
        UpdatedAt = now;
    }

    public void WithdrawNpcReturn(Instant now)
    {
        EnsureNotDeleted();

        NpcReturnRequestedAt = null;
        UpdatedAt = now;
    }

    public Character TransferTo(CampaignId campaignId, RuleSystemId ruleSystemId, int ruleSystemMajor, Instant now)
    {
        EnsureNotDeleted();
        EnsureNoNpc();

        var state = RequireFinishedState();
        var current = RequireCampaign();
        EnsureSameRuleSystem(ruleSystemId);

        if (current == campaignId)
        {
            throw new DomainException("The character already plays in this campaign.");
        }

        EnsureMajorIsNotNewerThan(ruleSystemMajor);

        return new Character(
            CharacterId.New(),
            OwnerId,
            RuleSystemId,
            Name,
            CharacterStatus.Active,
            state,
            draft: null,
            StateVersion,
            [new CampaignAssignment(campaignId, now, EndedAt: null)],
            new CharacterOrigin(Id, current, now),
            OwnerId is null ? campaignId : null,
            now,
            updatedAt: null,
            deletedAt: null,
            play: Play,
            calculation: Calculation,
            aliases: Aliases,
            migrationHold: HoldIn(ruleSystemMajor),
            refusedMigrations: RefusedMigrations.All,
            images: Images,
            additions: RecordedAdditions,
            calculationFailedAt: CalculationFailedAt);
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

    public bool NeedsMigrationTo(PluginVersion target) =>
        !IsDeleted && StateVersion < target && !RefusedMigrations.Refuses(target);

    public bool ReviseHold(PluginVersion target)
    {
        if (NeedsMigrationTo(target))
        {
            return false;
        }

        var before = MigrationHold;
        MigrationHold = before is { IsRefusal: true } ? before
            : StateVersion < target ? RefusedMigrations.Find(target.MajorLine)
            : null;
        return MigrationHold != before;
    }

    public void MapEntryReferences(EntryReferenceMap map)
    {
        State = State is { } state ? map("state", EntryReferenceForm.Json, state, StateMaxLength) : null;
        Draft = Draft?.MapStates(state => map("draft", EntryReferenceForm.Json, state, StateMaxLength));
        Play = Play is { } play ? map("play", EntryReferenceForm.Json, play, PlayMaxLength) : null;
        Calculation = Calculation?.WithEntryReferences(map);
        RecordedAdditions = [.. RecordedAdditions.Select(addition => addition.WithEntryReferences(map))];
        RemovedAdditions =
        [
            .. RemovedAdditions.Select(removed =>
                removed with { Addition = removed.Addition.WithEntryReferences(map) }),
        ];
    }

    public void KeepStateFor(PluginVersion version)
    {
        StateVersion = version;
        MigrationHold = null;
    }

    public void Migrate(CharacterBackup migrated)
    {
        EnsureNotDeleted();
        Apply(migrated with
        {
            State = migrated.State is { } state ? RequireState(state) : null,
            Draft = migrated.Draft?.MapStates(RequireState),
            Play = Text.Optional(migrated.Play, PlayMaxLength, "play values of a character"),
        });
        MigrationHold = null;
    }

    public void TakeMigrationBack(CharacterBackup backup, MigrationHold hold)
    {
        EnsureNotDeleted();
        Apply(backup);
        HoldMigration(hold);
    }

    public void HoldMigration(MigrationHold hold) =>
        MigrationHold = hold.IsRefusal ? RefusedMigrations.Add(hold) : hold;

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
        PluginVersion stateVersion,
        Instant now,
        string? name = null,
        ArticleId? npcArticleId = null) =>
        new(
            CharacterId.New(),
            ownerId,
            ruleSystemId,
            name,
            CharacterStatus.Draft,
            state: null,
            new WorkflowDraft(workflowId, stepId, RequireState(state), now),
            stateVersion,
            campaignId is { } campaign ? [new CampaignAssignment(campaign, now, EndedAt: null)] : [],
            origin: null,
            createdForCampaignId,
            now,
            updatedAt: null,
            deletedAt: null,
            npcArticleId: npcArticleId);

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

    private void EnsureNoNpc()
    {
        if (NpcArticleId is not null)
        {
            throw new DomainException("The character of an NPC stays with its article.");
        }
    }

    private void EnsureNoCompanion()
    {
        if (IsCompanion)
        {
            throw new DomainException("The character of an NPC stays in the campaign of its article. Copy it instead.");
        }
    }

    private void EnsureCanReturnToNpc()
    {
        EnsureNotDeleted();

        if (!IsCompanion)
        {
            throw new DomainException("Only a character that was an NPC becomes one again.");
        }
    }

    private void BecomeNpc()
    {
        NpcArticleId = CompanionArticleId;
        CompanionArticleId = null;
        NpcReturnRequestedAt = null;
        OwnerId = null;
    }

    private void EnsureHasOwner()
    {
        EnsureNoNpc();

        if (OwnerId is null)
        {
            throw new DomainException("A character without a player belongs to its campaign. Give it to a player first.");
        }
    }

    private void Apply(CharacterBackup values)
    {
        State = values.State;
        Draft = values.Draft;
        Play = values.Play;
        Calculation = values.Calculation;
        CalculationFailedAt = null;
        StateVersion = values.StateVersion;
    }

    private MigrationHold? HoldIn(int majorLine) =>
        MigrationHold?.Target.MajorLine == majorLine ? MigrationHold : null;

    private void EnsureAdditionsCanChange()
    {
        EnsureNotDeleted();
        RequireFinishedState();
        EnsureNotOnHold();
    }

    private void EnsureHasRoomFor(CompendiumEntryId entryId)
    {
        if (RecordedAdditions.Any(addition => addition.EntryId == entryId))
        {
            throw new DomainException("This character already has this addition.");
        }

        if (Additions.Count >= MaxAdditions)
        {
            throw new DomainException($"A character has at most {MaxAdditions} additions.");
        }
    }

    private void EnsureNotOnHold()
    {
        if (MigrationHold is not null)
        {
            throw new DomainException(
                "This character has not been migrated to the current version of its rule system, so its choices are locked.");
        }
    }

    private void EnsureIsCreated()
    {
        if (State is not null)
        {
            throw new DomainException("The creation of this character is finished.");
        }
    }

    private void EnsureNoOpenWorkflow()
    {
        if (Draft is not null)
        {
            throw new DomainException("Finish the open workflow of this character first.");
        }
    }

    private void EnsureMajorIsNotNewerThan(int ruleSystemMajor)
    {
        if (StateVersion.MajorLine > ruleSystemMajor)
        {
            throw new DomainException(
                $"This character uses major version {StateVersion.MajorLine} of its rule system, the campaign still uses {ruleSystemMajor}.");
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
