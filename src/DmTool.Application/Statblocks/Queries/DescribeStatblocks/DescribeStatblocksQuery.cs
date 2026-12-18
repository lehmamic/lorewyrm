using DmTool.Domain.Statblocks;
using Mediator;

namespace DmTool.Application.Statblocks.Queries.DescribeStatblocks;

public sealed record DescribeStatblocksQuery(IReadOnlyList<StatblockId> StatblockIds, string Locale = "en") : IQuery<IReadOnlyList<StatblockViewResponse>>;
