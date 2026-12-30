using NodaTime;

namespace DmTool.Application.Encounters;

public sealed record EncounterResponse(
    Guid Id,
    Guid CampaignId,
    string Title,
    IReadOnlyList<CombatantResponse> Combatants,
    IReadOnlyList<EncounterCharacterResponse> Party,
    bool UsesActiveParty,
    EncounterLinkResponse? Scene,
    EncounterLinkResponse? Session,
    Instant? PlayedAt,
    bool IsPlayed,
    Instant CreatedAt,
    Instant? UpdatedAt,
    IReadOnlyList<EncounterLinkResponse> Scenes,
    IReadOnlyList<HazardResponse> Hazards);
