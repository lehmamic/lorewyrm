using DmTool.Domain.Worlds;
using Mediator;

namespace DmTool.Application.Articles.Queries.ListWorldArticles;

public sealed record ListWorldArticlesQuery(WorldId WorldId) : IQuery<IReadOnlyList<ArticleSummaryResponse>>;
