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
    Instant? PlayedAt = null)
{
    public const string CollectionName = "encounters";

    public static EncounterDocument From(Encounter encounter) =>
        new(
            encounter.Id,
            encounter.CampaignId,
            encounter.Title,
            [.. encounter.Combatants.Select(CombatantDocument.From)],
            encounter.ParticipantIds,
            encounter.SceneId,
            encounter.SessionId,
            encounter.CreatedAt,
            encounter.UpdatedAt,
            encounter.DeletedAt,
            encounter.Version,
            encounter.PlayedAt);

    public Encounter ToEncounter() =>
        new(
            Id,
            CampaignId,
            Title,
            [.. Combatants.Select(combatant => combatant.ToCombatant())],
            ParticipantIds,
            SceneId,
            SessionId,
            CreatedAt,
            UpdatedAt,
            DeletedAt,
            Version,
            PlayedAt);
}
