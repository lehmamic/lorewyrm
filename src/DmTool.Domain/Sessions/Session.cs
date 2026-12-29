using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Invitations;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using NodaTime;

namespace DmTool.Domain.Sessions;

public sealed class Session : Entity<SessionId>, IReferencesEntries
{
    public const int TitleMaxLength = 120;
    public const int MaxGameMasterProposals = 10;
    public const int MaxProposals = 20;

    private readonly List<DateProposal> _proposals;

    public Session(
        SessionId id,
        CampaignId campaignId,
        string title,
        SessionStatus status,
        LocalDateTime? date,
        IEnumerable<DateProposal> proposals,
        SessionPlan plan,
        Instant createdAt,
        Instant? updatedAt,
        Instant? deletedAt,
        Instant? pollCancelledAt = null,
        long? version = null,
        SessionRun? run = null,
        Instant? playedAt = null,
        LocalDateTime? lastDate = null)
    {
        Id = id;
        CampaignId = campaignId;
        Title = title;
        Status = status;
        Date = date;
        LastDate = date ?? lastDate;
        _proposals = [.. proposals];
        Plan = new GameMasterSecret<SessionPlan>(plan);
        Run = new GameMasterSecret<SessionRun>(run ?? SessionRun.Empty);
        CreatedAt = createdAt;
        UpdatedAt = updatedAt;
        DeletedAt = deletedAt;
        PollCancelledAt = pollCancelledAt;
        Version = version;
        PlayedAt = playedAt;
    }

    public CampaignId CampaignId { get; }

    public string Title { get; private set; }

    public SessionStatus Status { get; private set; }

    public LocalDateTime? Date { get; private set; }

    // Stays when the date is taken away, because calendars may still have it
    public LocalDateTime? LastDate { get; private set; }

    public IReadOnlyList<DateProposal> Proposals => _proposals;

    public IEnumerable<DateProposal> LiveProposals => _proposals.Where(proposal => proposal.IsLive);

    public GameMasterSecret<SessionPlan> Plan { get; private set; }

    public GameMasterSecret<SessionRun> Run { get; private set; }

    public Instant CreatedAt { get; }

    public Instant? UpdatedAt { get; private set; }

    public Instant? DeletedAt { get; private set; }

    public Instant? PollCancelledAt { get; private set; }

    public long? Version { get; private set; }

    public Instant? PlayedAt { get; private set; }

    public bool IsDeleted => DeletedAt is not null;

    public IEnumerable<LocalDate> OccupiedDays =>
        Status == SessionStatus.DatePoll ? LiveProposals.Select(proposal => proposal.Date.Date)
        : Date is { } date ? [date.Date]
        : [];

    public bool CanReopenPoll => Status is SessionStatus.Draft or SessionStatus.Scheduled && LiveProposals.Any();

    public static Session Create(CampaignId campaignId, string title, LocalDateTime? date, Instant now) =>
        new(
            SessionId.New(),
            campaignId,
            RequireTitle(title),
            date is null ? SessionStatus.Draft : SessionStatus.Scheduled,
            date,
            [],
            SessionPlan.Empty,
            now,
            updatedAt: null,
            deletedAt: null);

    public void Rename(string title, Instant now)
    {
        EnsureNotDeleted();

        Title = RequireTitle(title);
        UpdatedAt = now;
    }

    public void Schedule(LocalDateTime date, Instant now)
    {
        EnsureNotDeleted();
        RequireStatus("be scheduled", SessionStatus.Draft, SessionStatus.Scheduled);

        MoveTo(SessionStatus.Scheduled, date, now);
    }

    public void ClearDate(Instant now)
    {
        EnsureNotDeleted();
        RequireStatus("lose its date", SessionStatus.Scheduled);

        MoveTo(SessionStatus.Draft, null, now);
    }

    public void OpenPoll(IReadOnlyList<LocalDateTime> dates, Instant now)
    {
        EnsureNotDeleted();
        RequireStatus("start a date poll", SessionStatus.Draft, SessionStatus.Scheduled);

        if (dates.Count is 0 or > MaxGameMasterProposals)
        {
            throw new DomainException($"A date poll starts with 1 to {MaxGameMasterProposals} dates.");
        }

        if (dates.Distinct().Count() != dates.Count)
        {
            throw DuplicateDate();
        }

        _proposals.Clear();
        _proposals.AddRange(dates.Select(DateProposal.ByGameMaster));
        MoveTo(SessionStatus.DatePoll, null, now);
    }

    public void CancelPoll(Instant now)
    {
        EnsurePollIsOpen();

        MoveTo(SessionStatus.Draft, null, now);
        PollCancelledAt = now;
    }

    public void ReopenPoll(Instant now)
    {
        EnsureNotDeleted();
        RequireStatus("reopen its date poll", SessionStatus.Draft, SessionStatus.Scheduled);

        if (!CanReopenPoll)
        {
            throw new DomainException("This session has no date poll to reopen.");
        }

        MoveTo(SessionStatus.DatePoll, null, now);
    }

    public void AddProposal(LocalDateTime date, Instant now)
    {
        EnsurePollIsOpen();

        Add(DateProposal.ByGameMaster(date), now);
    }

    public void ProposeDate(LocalDateTime date, UserId player, Instant now)
    {
        EnsurePollIsOpen();

        Add(DateProposal.ByPlayer(date, player), now);
    }

    public void RemoveProposal(DateProposalId id, Instant now)
    {
        EnsurePollIsOpen();

        var index = IndexOfLive(id);

        if (LiveProposals.Count() == 1)
        {
            throw new DomainException("A date poll needs at least one date. Cancel the poll instead.");
        }

        _proposals[index] = _proposals[index] with { RemovedAt = now };
        UpdatedAt = now;
    }

    public void RestoreProposal(DateProposalId id, Instant now)
    {
        EnsurePollIsOpen();

        var index = _proposals.FindIndex(proposal => proposal.Id == id);

        if (index < 0)
        {
            throw new DomainException("This date can no longer be restored.");
        }

        if (_proposals[index].IsLive)
        {
            return;
        }

        EnsureRoomFor(_proposals[index]);
        _proposals[index] = _proposals[index] with { RemovedAt = null };
        UpdatedAt = now;
    }

    public void Vote(DateProposalId id, UserId player, DateVote? vote, Instant now)
    {
        EnsurePollIsOpen();

        if (vote is { } value && !Enum.IsDefined(value))
        {
            throw new DomainException("The vote is not known.");
        }

        var index = IndexOfLive(id);
        _proposals[index] = _proposals[index].WithVote(player, vote);
        UpdatedAt = now;
    }

    public void FixDate(DateProposalId id, Instant now)
    {
        EnsurePollIsOpen();

        MoveTo(SessionStatus.Scheduled, _proposals[IndexOfLive(id)].Date, now);
    }

    // Like the page that leads a session: until another scene is entered, the group is in the start scene.
    public IReadOnlySet<ArticleId> SceneIdsOfPath()
    {
        var entered = Run.Value.Path.Select(step => step.SceneId).OfType<ArticleId>().ToHashSet();

        return entered.Count == 0 && Plan.Value.StartSceneId is { } start ? new HashSet<ArticleId> { start } : entered;
    }

    public void MarkPlayed(Instant now)
    {
        EnsureNotDeleted();
        RequireStatus("be marked as played", SessionStatus.Scheduled);

        MoveTo(SessionStatus.Played, Date, now);
    }

    public void ReopenPlayed(Instant now)
    {
        EnsureNotDeleted();
        RequireStatus("be planned again", SessionStatus.Played);

        MoveTo(SessionStatus.Scheduled, Date, now);
    }

    public void ChangeScenes(ArticleId? startSceneId, IReadOnlyList<ArticleId> expectedSceneIds, Instant now) =>
        ChangePlan(plan => plan.WithScenes(startSceneId, expectedSceneIds), now);

    public void ChangePrepTasks(IReadOnlyList<PrepTask> tasks, Instant now) =>
        ChangePlan(plan => plan.WithPrepTasks(tasks), now);

    public void ChangeGuestWorld(WorldId? guestWorldId, Instant now) =>
        ChangePlan(plan => plan.WithGuestWorld(guestWorldId), now);

    public void ChangePath(IReadOnlyList<SessionPathStep> path, Instant now) =>
        ChangeRun(run => run.WithPath(path), now);

    public void ChangeNotes(string notes, Instant now) => ChangeRun(run => run.WithNotes(notes), now);

    public void StartFight(EncounterId encounterId, IReadOnlyList<Contender> contenders, Instant now) =>
        ChangeRun(run => run.WithStartedFight(encounterId, contenders), now);

    public void StartNewFight(EncounterId encounterId, IReadOnlyList<Contender> contenders, Instant now) =>
        ChangeRun(run => run.WithNewFight(encounterId, contenders), now);

    public void AddFighters(EncounterId encounterId, IReadOnlyList<Contender> contenders, Instant now) =>
        ChangeRun(run => run.WithChangedFight(encounterId, fight => fight.Add(contenders)), now);

    public void ChangeFight(
        EncounterId encounterId,
        int round,
        FighterId? activeFighterId,
        IReadOnlyList<FighterState> fighters,
        IReadOnlyCollection<FighterId> removedFighterIds,
        Instant now) =>
        ChangeRun(
            run => run.WithChangedFight(
                encounterId, fight => fight.With(round, activeFighterId, fighters, removedFighterIds)),
            now);

    public void EndFight(
        EncounterId encounterId, Instant now, IReadOnlyDictionary<ArticleId, NpcVitals>? npcVitals = null) =>
        ChangeRun(
            run => run.WithChangedFight(
                encounterId, fight => fight.End(now, npcVitals ?? new Dictionary<ArticleId, NpcVitals>())),
            now);

    // What the stat block of an NPC says now, in every running fight.
    public void ChangeNpcMaximum(ArticleId npcId, int? maximum, Instant now) =>
        ChangeRun(run => run.WithNpcMaximum(npcId, maximum), now);

    public void ReopenFight(EncounterId encounterId, Instant now) =>
        ChangeRun(run => run.WithChangedFight(encounterId, fight => fight.Reopen()), now);

    public void MarkLoot(EncounterId encounterId, IReadOnlyList<LootMark> marks, Instant now) =>
        ChangeRun(run => run.WithChangedFight(encounterId, fight => fight.MarkLoot(marks)), now);

    public void AddNpc(ArticleId sceneId, ArticleId npcId, Instant now) =>
        ChangeRun(run => run.WithNpc(new SessionNpc(sceneId, npcId)), now);

    public void RemoveNpc(ArticleId sceneId, ArticleId npcId, Instant now) =>
        ChangeRun(run => run.WithoutNpc(new SessionNpc(sceneId, npcId)), now);

    public void SetCharacterPresence(CharacterId characterId, bool isPresent, Instant now) =>
        ChangeRun(
            run => isPresent ? run.WithoutAbsentCharacter(characterId) : run.WithAbsentCharacter(characterId), now);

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

    public void MapEntryReferences(EntryReferenceMap map)
    {
        Plan = new GameMasterSecret<SessionPlan>(Plan.Value.WithEntryReferences(map));
        Run = new GameMasterSecret<SessionRun>(Run.Value.WithEntryReferences(map));
    }

    public void MarkSaved(long version) => Version = version;

    private static string RequireTitle(string title) => Text.Required(title, TitleMaxLength, "title of a session");

    private static DomainException DuplicateDate() => new("Every date is proposed only once.");

    private void ChangePlan(Func<SessionPlan, SessionPlan> change, Instant now)
    {
        EnsureNotDeleted();

        Plan = new GameMasterSecret<SessionPlan>(change(Plan.Value));
        UpdatedAt = now;
    }

    private void ChangeRun(Func<SessionRun, SessionRun> change, Instant now)
    {
        EnsureNotDeleted();

        Run = new GameMasterSecret<SessionRun>(change(Run.Value));
        UpdatedAt = now;
    }

    private void MoveTo(SessionStatus status, LocalDateTime? date, Instant now)
    {
        Status = status;
        Date = date;
        LastDate = date ?? LastDate;
        PollCancelledAt = null;
        PlayedAt = status == SessionStatus.Played ? now : null;
        UpdatedAt = now;
    }

    private void Add(DateProposal proposal, Instant now)
    {
        EnsureRoomFor(proposal);

        _proposals.RemoveAll(known => known.RemovedAt is { } removedAt && !MembershipLimits.CanUndo(removedAt, now));
        _proposals.Add(proposal);
        UpdatedAt = now;
    }

    private void EnsureRoomFor(DateProposal proposal)
    {
        if (LiveProposals.Any(known => known.Date == proposal.Date))
        {
            throw DuplicateDate();
        }

        if (LiveProposals.Count() >= MaxProposals)
        {
            throw new DomainException($"A date poll has at most {MaxProposals} dates.");
        }

        if (proposal.ProposedBy is null
            && LiveProposals.Count(known => known.ProposedBy is null) >= MaxGameMasterProposals)
        {
            throw new DomainException($"The game master proposes at most {MaxGameMasterProposals} dates.");
        }
    }

    private int IndexOfLive(DateProposalId id)
    {
        var index = _proposals.FindIndex(proposal => proposal.Id == id && proposal.IsLive);

        return index < 0 ? throw new DomainException("This date is no longer part of the poll.") : index;
    }

    private void RequireStatus(string what, params ReadOnlySpan<SessionStatus> allowed)
    {
        if (!allowed.Contains(Status))
        {
            throw new DomainException($"A session with status {Status} cannot {what}.");
        }
    }

    private void EnsurePollIsOpen()
    {
        EnsureNotDeleted();

        if (Status != SessionStatus.DatePoll)
        {
            throw new DomainException("This session has no open date poll.");
        }
    }

    private void EnsureNotDeleted()
    {
        if (IsDeleted)
        {
            throw new DomainException("The session has been deleted.");
        }
    }
}
