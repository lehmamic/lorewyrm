using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Articles.Commands.RestoreArticle;

public sealed record RestoreArticleCommand(ArticleId ArticleId) : ICommand<ArticleResponse>;
