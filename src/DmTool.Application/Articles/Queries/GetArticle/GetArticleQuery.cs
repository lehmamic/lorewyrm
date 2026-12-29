using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Articles.Queries.GetArticle;

public sealed record GetArticleQuery(ArticleId ArticleId, string? Language = null) : IQuery<ArticleResponse>;
