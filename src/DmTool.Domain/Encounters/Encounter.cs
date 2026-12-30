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
    public const int MaxHazards = 50;
    public const int MaxParticipants = 50;
    public const int MaxScenes = 100;

    public Encounter(
        EncounterId id,
        CampaignId campaignId,
        string title,
        IReadOnlyList<Combatant> combatants,
        IReadOnlyList<CharacterId>? participantIds,
        IReadOnlyList<ArticleId> sceneIds,
        SessionId? sessionId,
        Instant createdAt,
        Instant? updatedAt,
        Instant? deletedAt,
        long? version = null,
        Instant? playedAt = null,
        IReadOnlyList<EncounterHazard>? hazards = null)
    {
        Id = id;
        CampaignId = campaignId;
        Title = title;
        Combatants = combatants;
        ParticipantIds = participantIds;
        SceneIds = sceneIds;
        SessionId = sessionId;
        CreatedAt = createdAt;
        UpdatedAt = updatedAt;
        DeletedAt = deletedAt;
        Version = version;
        PlayedAt = playedAt;
        Hazards = hazards ?? [];
    }

    public CampaignId CampaignId { get; }

    public string Title { get; private set; }

    public IReadOnlyList<Combatant> Combatants { get; private set; }

    public IReadOnlyList<EncounterHazard> Hazards { get; private set; }

    public IReadOnlyList<CharacterId>? ParticipantIds { get; private set; }

    public IReadOnlyList<ArticleId> SceneIds { get; private set; }

    public SessionId? SessionId { get; private set; }

    public Instant CreatedAt { get; }

    public Instant? UpdatedAt { get; private set; }

    public Instant? DeletedAt { get; private set; }

    public long? Version { get; private set; }

    public Instant? PlayedAt { get; private set; }

    public bool IsPlayed => PlayedAt is not null;

    public bool IsDeleted => DeletedAt is not null;

    public bool UsesActiveParty => ParticipantIds is null;

    public static Encounter Create(
        CampaignId campaignId, string title, IReadOnlyList<ArticleId> sceneIds, SessionId? sessionId, Instant now) =>
        new(
            EncounterId.New(),
            campaignId,
            RequireTitle(title),
            [],
            participantIds: null,
            RequireScenes(sceneIds),
            sessionId,
            now,
            updatedAt: null,
            deletedAt: null);

    public static IReadOnlyList<Character> PartyOf(CampaignId campaignId, IEnumerable<Character> characters) =>
        [.. characters.Where(character => character.PlaysIn(campaignId) && character.NpcArticleId is null)];

    public IReadOnlyList<Character> PartyAmong(IEnumerable<Character> characters) => PartyOf(CampaignId, characters);

    // An NPC that accompanies the group takes part as a character of the party. Its place here waits until it returns.
    public IReadOnlyList<Combatant> CombatantsBeside(IEnumerable<Character> characters)
    {
        var companions = characters.Where(character => !character.IsDeleted)
            .Select(character => character.CompanionArticleId).OfType<ArticleId>().ToHashSet();

        return [.. Combatants.Where(combatant => combatant.Source.NpcId is not { } npc || !companions.Contains(npc))];
    }

    public IEnumerable<Combatant> OpponentsBeside(IEnumerable<Character> characters) =>
        CombatantsBeside(characters).Where(combatant => combatant.Side == CombatantSide.Enemy);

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

    public void ChangeHazards(IReadOnlyList<EncounterHazard> hazards, Instant now)
    {
        EnsureNotDeleted();

        if (hazards.Count > MaxHazards)
        {
            throw new DomainException($"An encounter has at most {MaxHazards} hazards.");
        }

        if (hazards.DistinctBy(hazard => hazard.Id).Count() != hazards.Count)
        {
            throw new DomainException("Every hazard is listed only once.");
        }

        Hazards = [.. hazards];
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

    public void AssignScene(ArticleId sceneId, Instant now)
    {
        EnsureNotDeleted();

        if (!SceneIds.Contains(sceneId))
        {
            ChangeScenes([.. SceneIds, sceneId], now);
        }
    }

    public void UnassignScene(ArticleId sceneId, Instant now)
    {
        EnsureNotDeleted();

        if (SceneIds.Contains(sceneId))
        {
            ChangeScenes([.. SceneIds.Where(id => id != sceneId)], now);
        }
    }

    public void ChangeScenes(IReadOnlyList<ArticleId> sceneIds, Instant now)
    {
        EnsureNotDeleted();

        SceneIds = RequireScenes(sceneIds);
        UpdatedAt = now;
    }

    // An older client sees only the scene `shown`, so every other scene stays.
    public void ReplaceScene(ArticleId? shown, ArticleId? next, Instant now)
    {
        EnsureNotDeleted();

        if (shown == next)
        {
            return;
        }

        if (next is not { } replacement)
        {
            UnassignScene(shown!.Value, now);
        }
        else if (shown is { } former && SceneIds.Contains(former))
        {
            ChangeScenes(
                [.. SceneIds.Where(id => id != replacement).Select(id => id == former ? replacement : id)], now);
        }
        else
        {
            AssignScene(replacement, now);
        }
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

    public void MapEntryReferences(EntryReferenceMap map)
    {
        Combatants = [.. Combatants.Select(combatant => combatant.WithEntryReferences(map))];
        Hazards = [.. Hazards.Select(hazard => hazard.WithEntryReferences(map))];
    }

    public void MarkSaved(long version) => Version = version;

    private void ChangePlayed(Instant? playedAt, Instant now)
    {
        PlayedAt = playedAt;
        UpdatedAt = now;
    }

    private static string RequireTitle(string title) => Text.Required(title, TitleMaxLength, "title of an encounter");

    private static IReadOnlyList<ArticleId> RequireScenes(IReadOnlyList<ArticleId> sceneIds)
    {
        ArticleId[] distinct = [.. sceneIds.Distinct()];

        return distinct.Length <= MaxScenes
            ? distinct
            : throw new DomainException($"An encounter belongs to at most {MaxScenes} scenes.");
    }

    private void EnsureNotDeleted()
    {
        if (IsDeleted)
        {
            throw new DomainException("The encounter has been deleted.");
        }
    }
}
