using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Articles.Queries.ListAssignedNpcs;

public sealed record ListAssignedNpcsQuery(ArticleId ArticleId) : IQuery<IReadOnlyList<AssignedNpcResponse>>;
