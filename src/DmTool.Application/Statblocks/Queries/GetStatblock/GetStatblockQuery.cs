using DmTool.Domain.Statblocks;
using Mediator;

namespace DmTool.Application.Statblocks.Queries.GetStatblock;

public sealed record GetStatblockQuery(StatblockId StatblockId) : IQuery<StatblockResponse>;
