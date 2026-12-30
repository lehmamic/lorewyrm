using DmTool.Domain.Encounters;

namespace DmTool.Application.Encounters;

internal static class EncounterParts
{
    public static IEnumerable<object?> None(Encounter encounter) => [];

    public static IEnumerable<object?> Title(Encounter encounter) => [encounter.Title];

    public static IEnumerable<object?> Combatants(Encounter encounter) =>
        encounter.Combatants.SelectMany(combatant => (object?[])
        [
            combatant.Id, combatant.Name, combatant.Source, combatant.Side, combatant.Quantity, .. combatant.Loot,
        ]);

    public static IEnumerable<object?> Hazards(Encounter encounter) => encounter.Hazards;

    public static IEnumerable<object?> Participants(Encounter encounter) =>
        [encounter.UsesActiveParty, .. (encounter.ParticipantIds ?? []).Select(id => (object?)id)];

    public static IEnumerable<object?> Scenes(Encounter encounter) => encounter.SceneIds.Select(id => (object?)id);

    public static IEnumerable<object?> Session(Encounter encounter) => [encounter.SessionId];

    public static IEnumerable<object?> Played(Encounter encounter) => [encounter.PlayedAt];
}
