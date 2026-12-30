using DmTool.Application.Encounters;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Encounters;
using NodaTime;

namespace DmTool.Server.GraphQL.Encounters;

[GraphQLName("Encounter")]
public sealed record EncounterModel(
    EncounterId Id,
    [property: ID("Campaign")] CampaignId CampaignId,
    string Title,
    IReadOnlyList<CombatantModel> Combatants,
    [property: GraphQLDescription("Every finished character of the campaign, and who of them takes part.")]
    IReadOnlyList<EncounterCharacterModel> Party,
    [property: GraphQLDescription("True until the game master chooses the characters: every active one takes part.")]
    bool UsesActiveParty,
    [property: GraphQLDescription("The first of the scenes, or null when there is none.")]
    [property: GraphQLDeprecated("Use scenes, an encounter can belong to several.")]
    EncounterSceneModel? Scene,
    [property: GraphQLDescription("The session, or null when there is none or it was deleted.")]
    EncounterSessionModel? Session,
    [property: GraphQLDescription("When it was played: the end of its fight, or the moment the game master marked it by hand.")]
    Instant? PlayedAt,
    bool IsPlayed,
    Instant CreatedAt,
    Instant? UpdatedAt,
    [property: GraphQLDescription("The scenes it belongs to, without deleted ones.")]
    IReadOnlyList<EncounterSceneModel> Scenes,
    [property: GraphQLDescription("Traps, hazards and objects without a stat block. They do not count towards the difficulty.")]
    IReadOnlyList<HazardModel> Hazards)
{
    public static EncounterModel From(EncounterResponse encounter) =>
        new(
            EncounterId.From(encounter.Id),
            CampaignId.From(encounter.CampaignId),
            encounter.Title,
            [.. encounter.Combatants.Select(CombatantModel.From)],
            [.. encounter.Party.Select(EncounterCharacterModel.From)],
            encounter.UsesActiveParty,
            encounter.Scene is { } scene ? EncounterSceneModel.From(scene) : null,
            encounter.Session is { } session ? EncounterSessionModel.From(session) : null,
            encounter.PlayedAt,
            encounter.IsPlayed,
            encounter.CreatedAt,
            encounter.UpdatedAt,
            [.. encounter.Scenes.Select(EncounterSceneModel.From)],
            [.. encounter.Hazards.Select(HazardModel.From)]);
}
