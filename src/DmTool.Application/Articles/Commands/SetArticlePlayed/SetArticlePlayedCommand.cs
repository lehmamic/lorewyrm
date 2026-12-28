using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Articles.Commands.SetArticlePlayed;

public sealed record SetArticlePlayedCommand(ArticleId ArticleId, bool IsPlayed) : ICommand<ArticleResponse>;
