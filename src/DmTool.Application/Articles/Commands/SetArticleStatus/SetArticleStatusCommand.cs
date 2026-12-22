using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Articles.Commands.SetArticleStatus;

public sealed record SetArticleStatusCommand(
    ArticleId ArticleId, ArticleStatus Status, bool OnlyIfPublished = false) : ICommand<ArticleResponse>
{
    public static SetArticleStatusCommand ForRelease(ArticleId articleId, bool isReleased) =>
        isReleased
            ? new(articleId, ArticleStatus.Published)
            : new(articleId, ArticleStatus.Draft, OnlyIfPublished: true);
}
