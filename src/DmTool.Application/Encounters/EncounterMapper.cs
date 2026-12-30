using DmTool.Application.Articles;
using DmTool.Application.Characters;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Statblocks;
using Riok.Mapperly.Abstractions;

namespace DmTool.Application.Encounters;

[Mapper]
internal static partial class EncounterMapper
{
    [MapperIgnoreSource(nameof(Encounter.Combatants))]
    [MapperIgnoreSource(nameof(Encounter.Hazards))]
    [MapperIgnoreSource(nameof(Encounter.ParticipantIds))]
    [MapperIgnoreSource(nameof(Encounter.SceneIds))]
    [MapperIgnoreSource(nameof(Encounter.SessionId))]
    [MapperIgnoreSource(nameof(Encounter.DeletedAt))]
    [MapperIgnoreSource(nameof(Encounter.IsDeleted))]
    [MapperIgnoreSource(nameof(Encounter.Version))]
    public static partial EncounterResponse ToResponse(
        this Encounter encounter,
        IReadOnlyList<CombatantResponse> combatants,
        IReadOnlyList<EncounterCharacterResponse> party,
        EncounterLinkResponse? scene,
        EncounterLinkResponse? session,
        IReadOnlyList<EncounterLinkResponse> scenes,
        IReadOnlyList<HazardResponse> hazards);

    public static IEnumerable<EncounterCharacterResponse> ToEncounterResponses(
        this IEnumerable<Character> party, Func<Character, bool> takesPart) =>
        party
            .OrderBy(character => character.Name, StringComparer.OrdinalIgnoreCase)
            .ThenBy(character => character.Id.Value)
            .Select(character => character.ToEncounterResponse(takesPart(character)));

    private static EncounterCharacterResponse ToEncounterResponse(this Character character, bool takesPart) =>
        new(character.Id.Value, character.Name, CharacterState.LevelOf(character.State), character.Status, takesPart);

    [MapperIgnoreSource(nameof(Combatant.Name))]
    [MapProperty([nameof(Combatant.Source), nameof(CombatantSource.EntryId)], [nameof(CombatantResponse.EntryId)])]
    [MapProperty([nameof(Combatant.Source), nameof(CombatantSource.StatblockId)], [nameof(CombatantResponse.StatblockId)])]
    [MapProperty([nameof(Combatant.Source), nameof(CombatantSource.NpcId)], [nameof(CombatantResponse.NpcId)])]
    public static partial CombatantResponse ToResponse(this Combatant combatant, string name);

    public static HazardResponse ToResponse(this EncounterHazard hazard, string name) =>
        new(
            hazard.Id.Value, name, hazard.EntryId.Value, hazard.Quantity, hazard.Note, hazard.Initiative, hazard.Level);

    private static LootItemResponse ToResponse(CombatantLoot loot) =>
        new(loot.Item.EntryId?.Value, loot.Item.Text, loot.Carriers, loot.Item.Count);

    private static Guid MapEncounterId(EncounterId id) => id.Value;

    private static Guid MapCombatantId(CombatantId id) => id.Value;

    private static Guid MapCampaignId(CampaignId id) => id.Value;

    private static Guid MapStatblockId(StatblockId id) => id.Value;

    private static Guid MapArticleId(ArticleId id) => id.Value;

    private static string MapEntryId(CompendiumEntryId id) => id.Value;
}
