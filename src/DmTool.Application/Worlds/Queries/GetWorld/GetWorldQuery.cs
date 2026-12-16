using DmTool.Domain.Worlds;
using Mediator;

namespace DmTool.Application.Worlds.Queries.GetWorld;

public sealed record GetWorldQuery(WorldId WorldId) : IQuery<WorldResponse>;
