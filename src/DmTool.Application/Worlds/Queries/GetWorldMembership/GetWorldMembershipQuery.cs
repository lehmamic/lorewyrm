using DmTool.Domain.Worlds;
using Mediator;

namespace DmTool.Application.Worlds.Queries.GetWorldMembership;

public sealed record GetWorldMembershipQuery(WorldId WorldId) : IQuery<WorldMembershipResponse>;
