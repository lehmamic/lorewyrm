using DmTool.Application.Articles.Queries.ListArticlesByIds;
using DmTool.Application.Characters.Queries.ListCharacterAvatars;
using DmTool.Domain.Articles;
using DmTool.Domain.Characters;
using DmTool.Server.GraphQL.Articles;
using GreenDonut;
using Mediator;

namespace DmTool.Server.GraphQL.Sessions;

internal static class FighterDataLoaders
{
    [DataLoader(ServiceScope = DataLoaderServiceScope.OriginalScope)]
    public static async Task<IReadOnlyDictionary<CharacterId, string>> GetCharacterAvatarAsync(
        IReadOnlyList<CharacterId> ids, IMediator mediator, CancellationToken cancellationToken) =>
        (await mediator.Send(new ListCharacterAvatarsQuery([.. ids]), cancellationToken))
        .ToDictionary(avatar => CharacterId.From(avatar.CharacterId), avatar => avatar.AvatarImageId.ToString());

    [DataLoader(ServiceScope = DataLoaderServiceScope.OriginalScope)]
    public static async Task<IReadOnlyDictionary<ArticleId, ArticleModel>> GetFighterNpcAsync(
        IReadOnlyList<ArticleId> ids, IMediator mediator, CancellationToken cancellationToken) =>
        (await mediator.Send(new ListArticlesByIdsQuery([.. ids]), cancellationToken))
        .ToDictionary(article => ArticleId.From(article.Id), ArticleModel.From);
}
