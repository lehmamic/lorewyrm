using DmTool.Application.Articles;
using DmTool.Domain.Statblocks;
using Mediator;

namespace DmTool.Application.Statblocks.Queries.ListStatblockNpcs;

public sealed record ListStatblockNpcsQuery(StatblockId StatblockId) : IQuery<IReadOnlyList<ArticleSummaryResponse>>;
