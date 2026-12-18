using DmTool.Domain.Worlds;
using Mediator;

namespace DmTool.Application.Links.Queries.ListWorldLinkTargets;

public sealed record ListWorldLinkTargetsQuery(WorldId WorldId) : IQuery<IReadOnlyList<LinkTargetResponse>>;
