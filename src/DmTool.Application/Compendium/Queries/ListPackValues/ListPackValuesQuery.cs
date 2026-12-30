using Mediator;

namespace DmTool.Application.Compendium.Queries.ListPackValues;

public sealed record ListPackValuesQuery(IReadOnlyCollection<string> SystemIds) : IQuery<IReadOnlyList<PackValuesResponse>>;
