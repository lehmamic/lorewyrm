using DmTool.Application.Characters;
using DmTool.Application.Characters.Commands.AddCharacterAddition;
using DmTool.Application.Characters.Commands.AddNpcToGroup;
using DmTool.Application.Characters.Commands.AnswerNpcReturn;
using DmTool.Application.Characters.Commands.AssignCharacter;
using DmTool.Application.Characters.Commands.ChangeCharacterAliases;
using DmTool.Application.Characters.Commands.ChangeCharacterChoice;
using DmTool.Application.Characters.Commands.ChangeCharacterDetails;
using DmTool.Application.Characters.Commands.ChangeCharacterImages;
using DmTool.Application.Characters.Commands.ChangeCharacterName;
using DmTool.Application.Characters.Commands.ChangeCharacterOwner;
using DmTool.Application.Characters.Commands.ChangeCharacterPlay;
using DmTool.Application.Characters.Commands.ChangeCharacterStatus;
using DmTool.Application.Characters.Commands.CompleteCharacterWorkflow;
using DmTool.Application.Characters.Commands.ConfirmCharacterRuleSystemUpgrade;
using DmTool.Application.Characters.Commands.DeleteCharacter;
using DmTool.Application.Characters.Commands.DiscardCharacterWorkflow;
using DmTool.Application.Characters.Commands.RefreshCharacterCalculation;
using DmTool.Application.Characters.Commands.RemoveCharacterAddition;
using DmTool.Application.Characters.Commands.RemoveCharacterFromCampaign;
using DmTool.Application.Characters.Commands.RestoreCharacter;
using DmTool.Application.Characters.Commands.RestoreCharacterAddition;
using DmTool.Application.Characters.Commands.ReturnCharacterToNpc;
using DmTool.Application.Characters.Commands.ReturnToPreviousLevel;
using DmTool.Application.Characters.Commands.SaveCharacterDraft;
using DmTool.Application.Characters.Commands.StartCampaignCharacter;
using DmTool.Application.Characters.Commands.StartCharacter;
using DmTool.Application.Characters.Commands.StartCharacterWorkflow;
using DmTool.Application.Characters.Commands.StartNpcCharacter;
using DmTool.Application.Characters.Commands.StartOwnCharacter;
using DmTool.Application.Characters.Commands.TransferCharacter;
using DmTool.Application.Characters.Commands.WithdrawNpcReturn;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Users;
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
        [GraphQLDescription("The stateVersion the edit is based on. Refused when the character was migrated since.")] string? stateVersion,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(
            new SaveCharacterDraftCommand(id, stepId, state, name, stateVersion), cancellationToken));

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
        string locale = "en",
        [GraphQLDescription("The level that is open. Refused when the character is on another one by now.")] int? level = null) =>
        CharacterModel.From(await mediator.Send(
            new CompleteCharacterWorkflowCommand(id, locale, level), cancellationToken));

    [Error<ValidationError>]
    [ID("Character")]
    public static async Task<CharacterId> DeleteCharacterAsync(
        [ID("Character")] CharacterId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        await mediator.Send(new DeleteCharacterCommand(id), cancellationToken);

    [Error<ValidationError>]
    public static async Task<CharacterModel> RestoreCharacterAsync(
        [ID("Character")] CharacterId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new RestoreCharacterCommand(id), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CharacterModel> StartOwnCharacterAsync(
        string ruleSystemId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        [GraphQLDescription("At most the maxStartLevel of the rule system.")] int startLevel = 1) =>
        CharacterModel.From(await mediator.Send(new StartOwnCharacterCommand(ruleSystemId, startLevel), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CharacterModel> StartCampaignCharacterAsync(
        [ID("Campaign")] CampaignId campaignId,
        [ID("User")] UserId? ownerId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new StartCampaignCharacterCommand(campaignId, ownerId), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CharacterModel> ChangeCharacterStatusAsync(
        [ID("Character")] CharacterId id,
        CharacterStatusModel status,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new ChangeCharacterStatusCommand(id, status.ToDomain()), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CharacterModel> ChangeCharacterAliasesAsync(
        [ID("Character")] CharacterId id,
        IReadOnlyList<string> aliases,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new ChangeCharacterAliasesCommand(id, aliases), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CharacterModel> ChangeCharacterImagesAsync(
        [ID("Character")] CharacterId id,
        CharacterImagesData images,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new ChangeCharacterImagesCommand(id, images), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CharacterModel> ChangeCharacterNameAsync(
        [ID("Character")] CharacterId id,
        string name,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new ChangeCharacterNameCommand(id, name), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CharacterModel> AssignCharacterAsync(
        [ID("Character")] CharacterId id,
        [ID("Campaign")] CampaignId campaignId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new AssignCharacterCommand(id, campaignId), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CharacterModel> RemoveCharacterFromCampaignAsync(
        [ID("Character")] CharacterId id,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new RemoveCharacterFromCampaignCommand(id), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CharacterModel> ChangeCharacterOwnerAsync(
        [ID("Character")] CharacterId id,
        [ID("User")] UserId? ownerId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new ChangeCharacterOwnerCommand(id, ownerId), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CharacterModel> TransferCharacterAsync(
        [ID("Character")] CharacterId id,
        [ID("Campaign")] CampaignId campaignId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new TransferCharacterCommand(id, campaignId), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Changes play values with a JSON merge patch (RFC 7386).")]
    public static async Task<CharacterModel> ChangeCharacterPlayAsync(
        [ID("Character")] CharacterId id,
        string patch,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new ChangeCharacterPlayCommand(id, patch), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription(
        "Changes one choice of a finished character that is changeable at a rest, or fills in a required pick without an answer.")]
    public static async Task<CharacterModel> ChangeCharacterChoiceAsync(
        [ID("Character")] CharacterId id,
        [GraphQLDescription("Key of the choice in the choices of the character, such as create#watchword.")] string key,
        [GraphQLDescription("JSON, ChoiceSelection of the plugin API.")] string selection,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        string locale = "en") =>
        CharacterModel.From(await mediator.Send(
            new ChangeCharacterChoiceCommand(id, [new ChoiceSelectionChange(key, selection)], locale), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription(
        "Changes several choices of a finished character at once, checked as at its creation. All are stored or none.")]
    public static async Task<CharacterModel> ChangeCharacterChoicesAsync(
        [ID("Character")] CharacterId id,
        IReadOnlyList<ChoiceChangeInput> changes,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        string locale = "en") =>
        CharacterModel.From(await mediator.Send(
            new ChangeCharacterChoiceCommand(
                id, [.. changes.Select(change => new ChoiceSelectionChange(change.Key, change.Selection))], locale),
            cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription(
        "Changes texts about the person of a finished character, only the sent fields. All are stored or none.")]
    public static async Task<CharacterModel> ChangeCharacterDetailsAsync(
        [ID("Character")] CharacterId id,
        IReadOnlyList<DetailChangeInput> changes,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(
            new ChangeCharacterDetailsCommand(id, [.. changes.Select(change => new DetailChange(change.FieldId, change.Text))]),
            cancellationToken));

    [Error<ValidationError>]
    public static async Task<AddCharacterAdditionPayload> AddCharacterAdditionAsync(
        [ID("Character")] CharacterId id,
        string kindId,
        string entryId,
        string? note,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        [GraphQLDescription("The way of the entry when the rule system sets its terms.")] string? way = null,
        [GraphQLDescription("The total of the roll the way needs.")] int? rollTotal = null,
        string locale = "en") =>
        AddCharacterAdditionPayload.From(await mediator.Send(
            new AddCharacterAdditionCommand(id, kindId, entryId, note, way, rollTotal, locale), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CharacterModel> RemoveCharacterAdditionAsync(
        [ID("Character")] CharacterId id,
        string entryId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new RemoveCharacterAdditionCommand(id, entryId), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Takes back a removal of the last minutes: note, role and origin are as before.")]
    public static async Task<CharacterModel> RestoreCharacterAdditionAsync(
        [ID("Character")] CharacterId id,
        string entryId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new RestoreCharacterAdditionCommand(id, entryId), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CharacterModel> RefreshCharacterCalculationAsync(
        [ID("Character")] CharacterId id,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new RefreshCharacterCalculationCommand(id), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Moves a character without a campaign to the newest major version of its rule system. Only for its player.")]
    public static async Task<CharacterModel> ConfirmCharacterRuleSystemUpgradeAsync(
        [ID("Character")] CharacterId id,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new ConfirmCharacterRuleSystemUpgradeCommand(id), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CharacterModel> ReturnToPreviousLevelAsync(
        [ID("Character")] CharacterId id,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        [GraphQLDescription("The level that is open. Refused when the character is on another one by now.")] int? level = null) =>
        CharacterModel.From(await mediator.Send(new ReturnToPreviousLevelCommand(id, level), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CharacterModel> DiscardCharacterWorkflowAsync(
        [ID("Character")] CharacterId id,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new DiscardCharacterWorkflowCommand(id), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CharacterModel> StartNpcCharacterAsync(
        [ID("Article")] ArticleId articleId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new StartNpcCharacterCommand(articleId), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Lets an NPC with a character accompany the group. The character stays the same.")]
    public static async Task<CharacterModel> AddNpcToGroupAsync(
        [ID("Article")] ArticleId articleId,
        [ID("User")] UserId? ownerId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new AddNpcToGroupCommand(articleId, ownerId), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription(
        "Makes a character that was an NPC one again. With a player it only asks for it, see npcReturnRequestedAt.")]
    public static async Task<CharacterModel> ReturnCharacterToNpcAsync(
        [ID("Character")] CharacterId id,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new ReturnCharacterToNpcCommand(id), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("The player answers the game master. Null when the character is an NPC the viewer cannot open.")]
    public static async Task<CharacterModel?> AnswerNpcReturnAsync(
        [ID("Character")] CharacterId id,
        bool agrees,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        await mediator.Send(new AnswerNpcReturnCommand(id, agrees), cancellationToken) is { } character
            ? CharacterModel.From(character)
            : null;

    [Error<ValidationError>]
    public static async Task<CharacterModel> WithdrawNpcReturnAsync(
        [ID("Character")] CharacterId id,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterModel.From(await mediator.Send(new WithdrawNpcReturnCommand(id), cancellationToken));
}
