using DmTool.Application.Characters.Commands.ChangeCharacterSecret;
using DmTool.Application.Characters.Commands.CreateCharacterSecret;
using DmTool.Application.Characters.Commands.DeleteCharacterSecret;
using DmTool.Application.Characters.Commands.RestoreCharacterSecret;
using DmTool.Application.Characters.Commands.SetCharacterSecretRelease;
using DmTool.Domain.Characters;
using DmTool.Server.GraphQL.Errors;
using Mediator;

namespace DmTool.Server.GraphQL.Characters;

[MutationType]
internal static partial class CharacterSecretMutations
{
    [Error<ValidationError>]
    [GraphQLDescription("Writes a secret that only its author reads until it is released. Only for the player of the character.")]
    public static async Task<CharacterSecretModel> CreateCharacterSecretAsync(
        [ID("Character")] CharacterId characterId,
        string title,
        string? text,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterSecretModel.From(await mediator.Send(
            new CreateCharacterSecretCommand(characterId, new CharacterSecretContent(title, text)), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Replaces title and text of an own secret.")]
    public static async Task<CharacterSecretModel> ChangeCharacterSecretAsync(
        [ID("CharacterSecret")] CharacterSecretId id,
        string title,
        string? text,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterSecretModel.From(await mediator.Send(
            new ChangeCharacterSecretCommand(id, new CharacterSecretContent(title, text)), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Shows an own secret to the game masters of the current campaign, or hides it again.")]
    public static async Task<CharacterSecretModel> SetCharacterSecretReleaseAsync(
        [ID("CharacterSecret")] CharacterSecretId id,
        bool isReleased,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterSecretModel.From(await mediator.Send(
            new SetCharacterSecretReleaseCommand(id, isReleased), cancellationToken));

    [Error<ValidationError>]
    [ID("CharacterSecret")]
    public static async Task<CharacterSecretId> DeleteCharacterSecretAsync(
        [ID("CharacterSecret")] CharacterSecretId id,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        await mediator.Send(new DeleteCharacterSecretCommand(id), cancellationToken);

    [Error<ValidationError>]
    public static async Task<CharacterSecretModel> RestoreCharacterSecretAsync(
        [ID("CharacterSecret")] CharacterSecretId id,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CharacterSecretModel.From(await mediator.Send(new RestoreCharacterSecretCommand(id), cancellationToken));
}
