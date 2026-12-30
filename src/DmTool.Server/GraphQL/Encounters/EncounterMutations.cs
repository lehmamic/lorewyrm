using DmTool.Application.Articles;
using DmTool.Application.Encounters;
using DmTool.Application.Encounters.Commands.ChangeCombatantLoot;
using DmTool.Application.Encounters.Commands.ChangeEncounterCombatants;
using DmTool.Application.Encounters.Commands.ChangeEncounterHazards;
using DmTool.Application.Encounters.Commands.ChangeEncounterParticipants;
using DmTool.Application.Encounters.Commands.CreateEncounter;
using DmTool.Application.Encounters.Commands.DeleteEncounter;
using DmTool.Application.Encounters.Commands.LinkEncounterToScene;
using DmTool.Application.Encounters.Commands.LinkEncounterToSession;
using DmTool.Application.Encounters.Commands.RenameEncounter;
using DmTool.Application.Encounters.Commands.RestoreEncounter;
using DmTool.Application.Encounters.Commands.SetEncounterPlayed;
using DmTool.Application.Encounters.Commands.SetEncounterScene;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using DmTool.Server.GraphQL.Errors;
using Mediator;

namespace DmTool.Server.GraphQL.Encounters;

[MutationType]
internal static partial class EncounterMutations
{
    [Error<ValidationError>]
    public static async Task<EncounterModel> CreateEncounterAsync(
        [ID("Campaign")] CampaignId campaignId,
        string title,
        [ID("Article")] ArticleId? sceneId,
        [ID("Session")] SessionId? sessionId,
        [GraphQLDescription("The scenes of the encounter, in place of `sceneId`.")]
        [ID("Article")] IReadOnlyList<ArticleId>? sceneIds,
        IReadOnlyList<CombatantData>? combatants,
        [GraphQLDescription("Null lets every active character take part.")]
        [ID("Character")] IReadOnlyList<CharacterId>? participantIds,
        IReadOnlyList<HazardData>? hazards,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        EncounterModel.From(await mediator.Send(
            new CreateEncounterCommand(
                campaignId, title, sceneIds ?? (sceneId is { } scene ? [scene] : []), sessionId, combatants, participantIds,
                hazards),
            cancellationToken));

    [Error<ValidationError>]
    public static async Task<EncounterModel> RenameEncounterAsync(
        [ID("Encounter")] EncounterId id,
        string title,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        EncounterModel.From(await mediator.Send(new RenameEncounterCommand(id, title), cancellationToken));

    [Error<ValidationError>]
    public static async Task<EncounterModel> ChangeEncounterCombatantsAsync(
        [ID("Encounter")] EncounterId id,
        IReadOnlyList<CombatantData> combatants,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        EncounterModel.From(await mediator.Send(new ChangeEncounterCombatantsCommand(id, combatants), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Replaces all hazards of an encounter.")]
    public static async Task<EncounterModel> ChangeEncounterHazardsAsync(
        [ID("Encounter")] EncounterId id,
        IReadOnlyList<HazardData> hazards,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        EncounterModel.From(await mediator.Send(new ChangeEncounterHazardsCommand(id, hazards), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Adds and removes loot of one combatant, so that changes made meanwhile stay. "
        + "Takes out the last item equal to each one in `remove` (entry or text, count and carriers), then appends `add`.")]
    public static async Task<EncounterModel> ChangeCombatantLootAsync(
        [ID("Encounter")] EncounterId id,
        [ID("Combatant")] CombatantId combatantId,
        IReadOnlyList<LootItemData>? add,
        IReadOnlyList<LootItemData>? remove,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        EncounterModel.From(
            await mediator.Send(new ChangeCombatantLootCommand(id, combatantId, add ?? [], remove ?? []), cancellationToken));

    [Error<ValidationError>]
    public static async Task<EncounterModel> ChangeEncounterParticipantsAsync(
        [ID("Encounter")] EncounterId id,
        [GraphQLDescription("Null lets every active character take part.")]
        [ID("Character")] IReadOnlyList<CharacterId>? participantIds,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        EncounterModel.From(await mediator.Send(new ChangeEncounterParticipantsCommand(id, participantIds), cancellationToken));

    [Error<ValidationError>]
    public static async Task<EncounterModel> SetEncounterPlayedAsync(
        [ID("Encounter")] EncounterId id,
        bool isPlayed,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        EncounterModel.From(await mediator.Send(new SetEncounterPlayedCommand(id, isPlayed), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Adds an encounter to a scene, or removes it from there. Its other scenes stay.")]
    public static async Task<EncounterModel> SetEncounterSceneAsync(
        [ID("Encounter")] EncounterId id,
        [ID("Article")] ArticleId sceneId,
        bool isAssigned,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        EncounterModel.From(await mediator.Send(new SetEncounterSceneCommand(id, sceneId, isAssigned), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Replaces the scene that `scene` shows, or removes it without a value. Every other scene stays.")]
    [GraphQLDeprecated("Use setEncounterScene.")]
    public static async Task<EncounterModel> LinkEncounterToSceneAsync(
        [ID("Encounter")] EncounterId id,
        [ID("Article")] ArticleId? sceneId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        EncounterModel.From(await mediator.Send(new LinkEncounterToSceneCommand(id, sceneId), cancellationToken));

    [Error<ValidationError>]
    public static async Task<EncounterModel> LinkEncounterToSessionAsync(
        [ID("Encounter")] EncounterId id,
        [ID("Session")] SessionId? sessionId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        EncounterModel.From(await mediator.Send(new LinkEncounterToSessionCommand(id, sessionId), cancellationToken));

    [Error<ValidationError>]
    public static async Task<EncounterModel> RestoreEncounterAsync(
        [ID("Encounter")] EncounterId id,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        EncounterModel.From(await mediator.Send(new RestoreEncounterCommand(id), cancellationToken));

    [Error<ValidationError>]
    [ID("Encounter")]
    public static async Task<EncounterId> DeleteEncounterAsync(
        [ID("Encounter")] EncounterId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        await mediator.Send(new DeleteEncounterCommand(id), cancellationToken);
}
