using DmTool.Application.Characters.Commands.CompleteCharacterWorkflow;
using DmTool.Application.Characters.Commands.DeleteCharacter;
using DmTool.Application.Characters.Commands.RestoreCharacter;
using DmTool.Application.Characters.Commands.SaveCharacterDraft;
using DmTool.Application.Characters.Commands.StartCharacter;
using DmTool.Application.Characters.Commands.StartCharacterWorkflow;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Server.GraphQL.Errors;
using Mediator;

namespace DmTool.Server.GraphQL.Characters;

[MutationType]
internal static partial class CharacterMutations
{
    [Error<ValidationError>]
    public static async Task<CharacterModel> StartCharacterAsync(
        [ID("Campaign")] CampaignId campaignId,
        string workflowId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new StartCharacterCommand(campaignId, workflowId), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CharacterModel> SaveCharacterDraftAsync(
        [ID("Character")] CharacterId id,
        string stepId,
        string state,
        string? name,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new SaveCharacterDraftCommand(id, stepId, state, name), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CharacterModel> StartCharacterWorkflowAsync(
        [ID("Character")] CharacterId id,
        string workflowId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new StartCharacterWorkflowCommand(id, workflowId), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CharacterModel> CompleteCharacterWorkflowAsync(
        [ID("Character")] CharacterId id,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        string locale = "en") =>
        CharacterModel.From(await mediator.Send(new CompleteCharacterWorkflowCommand(id, locale), cancellationToken));

    [Error<ValidationError>]
    [ID("Character")]
    public static async Task<CharacterId> DeleteCharacterAsync(
        [ID("Character")] CharacterId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        await mediator.Send(new DeleteCharacterCommand(id), cancellationToken);

    [Error<ValidationError>]
    public static async Task<CharacterModel> RestoreCharacterAsync(
        [ID("Character")] CharacterId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new RestoreCharacterCommand(id), cancellationToken));
}
