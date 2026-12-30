using System.ComponentModel;
using DmTool.Application.Encounters;
using DmTool.Application.Encounters.Commands.ChangeEncounterCombatants;
using DmTool.Application.Encounters.Commands.ChangeEncounterHazards;
using DmTool.Application.Encounters.Commands.ChangeEncounterParticipants;
using DmTool.Application.Encounters.Commands.CreateEncounter;
using DmTool.Application.Encounters.Commands.DeleteEncounter;
using DmTool.Application.Encounters.Commands.LinkEncounterToSession;
using DmTool.Application.Encounters.Commands.RenameEncounter;
using DmTool.Application.Encounters.Commands.RestoreEncounter;
using DmTool.Application.Encounters.Commands.SetEncounterPlayed;
using DmTool.Application.Encounters.Commands.SetEncounterScenes;
using DmTool.Application.Encounters.Queries.GetEncounter;
using DmTool.Application.Encounters.Queries.ListCampaignEncounters;
using DmTool.Application.Encounters.Queries.RateEncounters;
using DmTool.Application.Exceptions;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using Mediator;
using ModelContextProtocol.Server;

namespace DmTool.Server.Mcp;

[McpServerToolType]
public sealed class EncounterTools(IMediator mediator)
{
    [McpServerTool(Name = "list_encounters", ReadOnly = true)]
    [Description("Lists the saved encounters of a campaign with combatants and party (game master; empty for players).")]
    public async Task<IReadOnlyList<EncounterResponse>> ListEncounters(
        [Description("The id of the campaign (a UUID).")] Guid campaignId,
        CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new ListCampaignEncountersQuery(CampaignId.From(campaignId)), cancellationToken));

    [McpServerTool(Name = "get_encounter", ReadOnly = true)]
    [Description("Returns one saved encounter with combatants, party, scene and session.")]
    public async Task<EncounterResponse> GetEncounter(
        [Description("The id of the encounter (a UUID).")] Guid encounterId,
        CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new GetEncounterQuery(EncounterId.From(encounterId)), cancellationToken));

    [McpServerTool(Name = "rate_saved_encounters", ReadOnly = true)]
    [Description("Rates the difficulty of saved encounters for their party by the rule plugin of the campaign. An issue says why one cannot be rated.")]
    public async Task<IReadOnlyList<EncounterRatingResponse>> RateSavedEncounters(
        [Description("The ids of the encounters (UUIDs).")] IReadOnlyList<Guid> encounterIds,
        [Description("Language of the texts, en or de.")] string locale = "en",
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new RateEncountersQuery([.. encounterIds.Select(EncounterId.From)], locale), cancellationToken));

    [McpServerTool(Name = "create_encounter")]
    [Description("Creates an empty encounter in a campaign. Add opponents and allies with change_encounter_combatants.")]
    public async Task<EncounterResponse> CreateEncounter(
        [Description("The id of the campaign (a UUID).")] Guid campaignId,
        [Description("The title of the encounter.")] string title,
        [Description("The id of the scene it belongs to (a UUID). Pass this or sceneIds.")] Guid? sceneId = null,
        [Description("The id of the session it belongs to (a UUID).")] Guid? sessionId = null,
        [Description("The ids of all scenes it belongs to (UUIDs). Pass this or sceneId.")] IReadOnlyList<Guid>? sceneIds = null,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new CreateEncounterCommand(
                CampaignId.From(campaignId),
                title,
                Scenes(sceneId, sceneIds),
                sessionId is { } session ? SessionId.From(session) : null), cancellationToken));

    [McpServerTool(Name = "change_encounter_combatants")]
    [Description("Replaces all combatants of an encounter. Read the encounter first and pass the existing combatants complete, with their ids and loot: a combatant or loot you leave out is removed. rate_saved_encounters rates the result.")]
    public async Task<EncounterResponse> ChangeEncounterCombatants(
        [Description("The id of the encounter (a UUID).")] Guid encounterId,
        [Description(
            "All combatants: id (leave it out for a new one), name, side (Enemy or Ally), quantity, loot (each an entryId or a text, with carriers: "
            + "how many of the quantity have it, 0 for each of them, left out keeps the saved value; for an entryId also count: how many of the entry "
            + "each carrier has, left out keeps the saved value, otherwise 1) and exactly one "
            + "source: entryId (a compendium entry, e.g. of a monster), statblockId (an own stat block) or npcId (a Person of the campaign).")]
        IReadOnlyList<CombatantData> combatants,
        CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new ChangeEncounterCombatantsCommand(EncounterId.From(encounterId), combatants), cancellationToken));

    [McpServerTool(Name = "change_encounter_hazards")]
    [Description("Replaces all hazards of an encounter: compendium entries without a stat block, such as traps and siege weapons. Read the encounter first and pass the existing hazards complete, with their ids: a hazard you leave out is removed. They do not change the difficulty.")]
    public async Task<EncounterResponse> ChangeEncounterHazards(
        [Description("The id of the encounter (a UUID).")] Guid encounterId,
        [Description(
            "All hazards: id (leave it out for a new one), name, entryId (a compendium entry of a type that the rule system names as a hazard), "
            + "quantity (1 to 50), note, initiative (a fixed value, leave it out to keep it out of the initiative) and level (only "
            + "when the person asks for one).")]
        IReadOnlyList<HazardData> hazards,
        CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new ChangeEncounterHazardsCommand(EncounterId.From(encounterId), hazards), cancellationToken));

    [McpServerTool(Name = "change_encounter_participants")]
    [Description("Replaces which characters take part in an encounter. Read the encounter first and pass every character that should stay, or leave characterIds out to follow all active characters.")]
    public async Task<EncounterResponse> ChangeEncounterParticipants(
        [Description("The id of the encounter (a UUID).")] Guid encounterId,
        [Description("The ids of the characters (UUIDs), or null for all active characters of the campaign.")] IReadOnlyList<Guid>? characterIds = null,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new ChangeEncounterParticipantsCommand(
                EncounterId.From(encounterId), characterIds is null ? null : [.. characterIds.Select(CharacterId.From)]), cancellationToken));

    [McpServerTool(Name = "link_encounter_to_scene")]
    [Description("Replaces all scenes of an encounter: with sceneIds those scenes, with sceneId exactly this one, with neither none. Read the encounter first and pass every scene that should stay.")]
    public async Task<EncounterResponse> LinkEncounterToScene(
        [Description("The id of the encounter (a UUID).")] Guid encounterId,
        [Description("The id of the only scene (a UUID). Pass this or sceneIds.")] Guid? sceneId = null,
        [Description("The ids of all scenes (UUIDs). Pass this or sceneId.")] IReadOnlyList<Guid>? sceneIds = null,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new SetEncounterScenesCommand(EncounterId.From(encounterId), Scenes(sceneId, sceneIds)), cancellationToken));

    [McpServerTool(Name = "link_encounter_to_session")]
    [Description("Links an encounter to a session of the campaign or removes the link.")]
    public async Task<EncounterResponse> LinkEncounterToSession(
        [Description("The id of the encounter (a UUID).")] Guid encounterId,
        [Description("The id of the session (a UUID), or null to remove the link.")] Guid? sessionId,
        CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new LinkEncounterToSessionCommand(
                EncounterId.From(encounterId), sessionId is { } session ? SessionId.From(session) : null), cancellationToken));

    [McpServerTool(Name = "set_encounter_played")]
    [Description("Marks an encounter as played or removes the mark. Ending its fight in a session marks it by itself.")]
    public async Task<EncounterResponse> SetEncounterPlayed(
        [Description("The id of the encounter (a UUID).")] Guid encounterId,
        [Description("True when it was played, false when it is still open.")] bool isPlayed,
        CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new SetEncounterPlayedCommand(EncounterId.From(encounterId), isPlayed), cancellationToken));

    [McpServerTool(Name = "rename_encounter")]
    [Description("Changes the title of an encounter.")]
    public async Task<EncounterResponse> RenameEncounter(
        [Description("The id of the encounter (a UUID).")] Guid encounterId,
        [Description("The new title.")] string title,
        CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new RenameEncounterCommand(EncounterId.From(encounterId), title), cancellationToken));

    [McpServerTool(Name = "delete_encounter", Destructive = true)]
    [Description("Deletes an encounter; it can be restored with restore_encounter.")]
    public async Task<Guid> DeleteEncounter(
        [Description("The id of the encounter (a UUID).")] Guid encounterId,
        CancellationToken cancellationToken) =>
        (await McpErrors.TranslateAsync(() => mediator.Send(
            new DeleteEncounterCommand(EncounterId.From(encounterId)), cancellationToken))).Value;

    [McpServerTool(Name = "restore_encounter")]
    [Description("Restores a deleted encounter.")]
    public async Task<EncounterResponse> RestoreEncounter(
        [Description("The id of the encounter (a UUID).")] Guid encounterId,
        CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new RestoreEncounterCommand(EncounterId.From(encounterId)), cancellationToken));

    private static IReadOnlyList<ArticleId> Scenes(Guid? sceneId, IReadOnlyList<Guid>? sceneIds) =>
        (sceneId, sceneIds) switch
        {
            (null, null) => [],
            (null, { } ids) => [.. ids.Select(ArticleId.From)],
            ({ } id, null) => [ArticleId.From(id)],
            _ => throw new InvalidInputException("Pass sceneIds or sceneId, not both."),
        };
}
