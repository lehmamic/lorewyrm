using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Domain.Encounters;

public sealed class Encounter : Entity<EncounterId>, IReferencesEntries
{
    public const int TitleMaxLength = 120;
    public const int MaxCombatants = 100;
    public const int MaxParticipants = 50;

    public Encounter(
        EncounterId id,
        CampaignId campaignId,
        string title,
        IReadOnlyList<Combatant> combatants,
        IReadOnlyList<CharacterId>? participantIds,
        ArticleId? sceneId,
        SessionId? sessionId,
        Instant createdAt,
        Instant? updatedAt,
        Instant? deletedAt,
        long? version = null,
        Instant? playedAt = null)
    {
        Id = id;
        CampaignId = campaignId;
        Title = title;
        Combatants = combatants;
        ParticipantIds = participantIds;
        SceneId = sceneId;
        SessionId = sessionId;
        CreatedAt = createdAt;
        UpdatedAt = updatedAt;
        DeletedAt = deletedAt;
        Version = version;
        PlayedAt = playedAt;
    }

    public CampaignId CampaignId { get; }

    public string Title { get; private set; }

    public IReadOnlyList<Combatant> Combatants { get; private set; }

    public IReadOnlyList<CharacterId>? ParticipantIds { get; private set; }

    public ArticleId? SceneId { get; private set; }

    public SessionId? SessionId { get; private set; }

    public Instant CreatedAt { get; }

    public Instant? UpdatedAt { get; private set; }

    public Instant? DeletedAt { get; private set; }

    public long? Version { get; private set; }

    public Instant? PlayedAt { get; private set; }

    public bool IsPlayed => PlayedAt is not null;

    public bool IsDeleted => DeletedAt is not null;

    public bool UsesActiveParty => ParticipantIds is null;

    public IEnumerable<Combatant> Opponents => Combatants.Where(combatant => combatant.Side == CombatantSide.Enemy);

    public static Encounter Create(
        CampaignId campaignId, string title, ArticleId? sceneId, SessionId? sessionId, Instant now) =>
        new(
            EncounterId.New(),
            campaignId,
            RequireTitle(title),
            [],
            participantIds: null,
            sceneId,
            sessionId,
            now,
            updatedAt: null,
            deletedAt: null);

    public IReadOnlyList<Character> PartyAmong(IEnumerable<Character> characters) =>
        [.. characters.Where(character =>
            character is { IsDeleted: false, State: not null, Status: not CharacterStatus.Draft }
            && character.CampaignId == CampaignId)];

    public IReadOnlyList<Character> ParticipantsAmong(IEnumerable<Character> characters) =>
        [.. PartyAmong(characters).Where(character => ParticipantIds is { } chosen
            ? chosen.Contains(character.Id)
            : character.Status == CharacterStatus.Active)];

    public void Rename(string title, Instant now)
    {
        EnsureNotDeleted();

        Title = RequireTitle(title);
        UpdatedAt = now;
    }

    public void ChangeCombatants(IReadOnlyList<Combatant> combatants, Instant now)
    {
        EnsureNotDeleted();

        if (combatants.Count > MaxCombatants)
        {
            throw new DomainException($"An encounter has at most {MaxCombatants} combatants.");
        }

        if (combatants.DistinctBy(combatant => combatant.Id).Count() != combatants.Count)
        {
            throw new DomainException("Every combatant is listed only once.");
        }

        var npcIds = combatants.Select(combatant => combatant.Source.NpcId).Where(npcId => npcId is not null).ToList();

        if (npcIds.Distinct().Count() != npcIds.Count)
        {
            throw new DomainException("An NPC takes part only once.");
        }

        Combatants = [.. combatants];
        UpdatedAt = now;
    }

    public void ChangeParticipants(IReadOnlyCollection<CharacterId>? participantIds, Instant now)
    {
        EnsureNotDeleted();

        CharacterId[]? chosen = participantIds is null ? null : [.. participantIds.Distinct()];

        if (chosen?.Length > MaxParticipants)
        {
            throw new DomainException($"An encounter has at most {MaxParticipants} characters.");
        }

        ParticipantIds = chosen;
        UpdatedAt = now;
    }

    public void LinkScene(ArticleId? sceneId, Instant now)
    {
        EnsureNotDeleted();

        SceneId = sceneId;
        UpdatedAt = now;
    }

    public void LinkSession(SessionId? sessionId, Instant now)
    {
        EnsureNotDeleted();

        SessionId = sessionId;
        UpdatedAt = now;
    }

    public void MarkPlayed(Instant playedAt, Instant now)
    {
        EnsureNotDeleted();

        if (!IsPlayed)
        {
            ChangePlayed(playedAt, now);
        }
    }

    public void MarkUnplayed(Instant now)
    {
        EnsureNotDeleted();

        if (IsPlayed)
        {
            ChangePlayed(null, now);
        }
    }

    public void TakeBackPlayed(Instant endedAt, Instant? otherEndedAt, Instant now)
    {
        EnsureNotDeleted();

        if (PlayedAt == endedAt)
        {
            ChangePlayed(otherEndedAt, now);
        }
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

    public void MapEntryReferences(EntryReferenceMap map) =>
        Combatants = [.. Combatants.Select(combatant => combatant.WithEntryReferences(map))];

    public void MarkSaved(long version) => Version = version;

    private void ChangePlayed(Instant? playedAt, Instant now)
    {
        PlayedAt = playedAt;
        UpdatedAt = now;
    }

    private static string RequireTitle(string title) => Text.Required(title, TitleMaxLength, "title of an encounter");

    private void EnsureNotDeleted()
    {
        if (IsDeleted)
        {
            throw new DomainException("The encounter has been deleted.");
        }
    }
}
