using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Articles;
using DmTool.Application.Authorization;
using DmTool.Application.Characters.Secrets;
using DmTool.Application.Exceptions;
using DmTool.Domain.Characters;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.RestoreCharacter;

public sealed class RestoreCharacterCommandHandler(
    ICharacterRepository characters,
    IArticleRepository articles,
    CharacterAccess access,
    CharacterSecrets secrets,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<RestoreCharacterCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(RestoreCharacterCommand command, CancellationToken cancellationToken)
    {
        var character = await characters.LoadAsync(command.CharacterId, cancellationToken);
        await access.AuthorizeEditAsync(character, policy, cancellationToken);

        await EnsureIsStillTheNpcAsync(character, cancellationToken);
        character.Restore(clock.GetCurrentInstant());
        await secrets.KeepAsync(character.Id, cancellationToken);
        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }

    // An NPC may have got another character since this one was deleted.
    private async Task EnsureIsStillTheNpcAsync(Character character, CancellationToken cancellationToken)
    {
        if ((character.CompanionArticleId ?? character.NpcArticleId) is not { } articleId
            || await articles.FindByIdAsync(articleId, cancellationToken) is not { } article)
        {
            return;
        }

        if (character.IsDeleted)
        {
            await characters.EnsureNoCompanionAsync(article, cancellationToken);
        }

        if (character.IsCompanion
            && article.Npc?.Statblock?.Value.CharacterId is { } linked
            && linked != character.Id
            && await characters.FindByIdAsync(linked, cancellationToken) is { IsDeleted: false })
        {
            throw new InvalidInputException("This NPC has another character by now. Delete that one first.");
        }
    }
}
