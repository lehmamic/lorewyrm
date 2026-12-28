using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Articles.Queries.ListArticlesByIds;

public sealed record ListArticlesByIdsQuery(IReadOnlyList<ArticleId> ArticleIds) : IQuery<IReadOnlyList<ArticleResponse>>;
