using Mediator;

namespace DmTool.Application.Worlds.Queries.ListMyWorlds;

public sealed record ListMyWorldsQuery : IQuery<IReadOnlyList<WorldResponse>>;
