using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Articles.Commands.SetArticleNpc;

public sealed record SetArticleNpcCommand(ArticleId ArticleId, ArticleId NpcId, bool IsAssigned) : ICommand<ArticleResponse>;
