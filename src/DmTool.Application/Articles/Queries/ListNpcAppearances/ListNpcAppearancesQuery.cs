using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Articles.Queries.ListNpcAppearances;

public sealed record ListNpcAppearancesQuery(ArticleId ArticleId, string LinkId) : IQuery<NpcAppearancesResponse>;
