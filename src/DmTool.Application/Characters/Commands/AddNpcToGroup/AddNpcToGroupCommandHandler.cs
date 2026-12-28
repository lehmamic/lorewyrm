using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Articles;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain.Articles;
using DmTool.Domain.Characters;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.AddNpcToGroup;

public sealed class AddNpcToGroupCommandHandler(
    IArticleRepository articles,
    ArticleScopes scopes,
    ICharacterRepository characters,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<AddNpcToGroupCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(AddNpcToGroupCommand command, CancellationToken cancellationToken)
    {
        var article = await articles.LoadLiveAsync(command.ArticleId, cancellationToken);
        var grant = await scopes.AuthorizeAsync(article.Scope, ArticleAccessLevel.Edit, policy, cancellationToken);
        article.EnsureIsNpc();
        grant.Campaign!.EnsureMember(command.OwnerId);

        var character = await FindCharacterAsync(article, cancellationToken)
                        ?? throw new InvalidInputException(
                            "Only an NPC with a character joins the group. Create a character for this NPC first.");

        await characters.EnsureNoCompanionAsync(article, cancellationToken);
        character.JoinGroup(command.OwnerId, clock.GetCurrentInstant());
        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }

    private async Task<Character?> FindCharacterAsync(Article article, CancellationToken cancellationToken) =>
        article.Npc?.Statblock?.Value.CharacterId is { } id
        && await characters.FindByIdAsync(id, cancellationToken) is { IsDeleted: false } character
            ? character
            : null;
}
