using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Encounters;

internal sealed record EncounterDocument(
    EncounterId Id,
    CampaignId CampaignId,
    string Title,
    IReadOnlyList<CombatantDocument> Combatants,
    IReadOnlyList<CharacterId>? ParticipantIds,
    ArticleId? SceneId,
    SessionId? SessionId,
    Instant CreatedAt,
    Instant? UpdatedAt,
    Instant? DeletedAt,
    long? Version = null,
    Instant? PlayedAt = null,
    IReadOnlyList<ArticleId>? SceneIds = null,
    IReadOnlyList<HazardDocument>? Hazards = null)
{
    public const string CollectionName = "encounters";

    public IReadOnlyList<ArticleId> CurrentSceneIds => SceneIds ?? (SceneId is { } single ? [single] : []);

    public static EncounterDocument From(Encounter encounter) =>
        new(
            encounter.Id,
            encounter.CampaignId,
            encounter.Title,
            [.. encounter.Combatants.Select(CombatantDocument.From)],
            encounter.ParticipantIds,
            encounter.SceneIds is [var first, ..] ? first : null,
            encounter.SessionId,
            encounter.CreatedAt,
            encounter.UpdatedAt,
            encounter.DeletedAt,
            encounter.Version,
            encounter.PlayedAt,
            encounter.SceneIds,
            [.. encounter.Hazards.Select(HazardDocument.From)]);

    public Encounter ToEncounter() =>
        new(
            Id,
            CampaignId,
            Title,
            [.. Combatants.Select(combatant => combatant.ToCombatant())],
            ParticipantIds,
            CurrentSceneIds,
            SessionId,
            CreatedAt,
            UpdatedAt,
            DeletedAt,
            Version,
            PlayedAt,
            [.. (Hazards ?? []).Select(hazard => hazard.ToHazard())]);
}
