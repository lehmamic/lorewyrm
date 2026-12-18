using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Articles.Commands.SetArticleRelease;

public sealed record SetArticleReleaseCommand(ArticleId ArticleId, bool IsReleased) : ICommand<ArticleResponse>;
