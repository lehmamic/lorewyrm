using DmTool.Application.Compendium.Queries.ListPackValues;
using GreenDonut;
using Mediator;

namespace DmTool.Server.GraphQL.RulePlugins;

internal static class PackValuesDataLoaders
{
    [DataLoader(ServiceScope = DataLoaderServiceScope.OriginalScope)]
    public static async Task<IReadOnlyDictionary<string, string>> GetPackValuesBySystemAsync(
        IReadOnlyList<string> systemIds, IMediator mediator, CancellationToken cancellationToken) =>
        (await mediator.Send(new ListPackValuesQuery(systemIds), cancellationToken))
            .ToDictionary(found => found.SystemId, found => found.Values, StringComparer.Ordinal);
}
