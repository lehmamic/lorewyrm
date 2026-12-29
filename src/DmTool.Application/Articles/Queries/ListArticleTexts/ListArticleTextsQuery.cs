using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Articles.Queries.ListArticleTexts;

public sealed record ListArticleTextsQuery(ArticleId ArticleId) : IQuery<IReadOnlyList<ArticleTextResponse>>;
