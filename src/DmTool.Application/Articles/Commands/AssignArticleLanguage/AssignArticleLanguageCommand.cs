using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Articles.Commands.AssignArticleLanguage;

public sealed record AssignArticleLanguageCommand(ArticleId ArticleId, string From, string To) : ICommand<ArticleResponse>;
