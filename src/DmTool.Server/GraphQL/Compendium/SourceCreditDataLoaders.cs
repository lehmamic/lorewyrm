using DmTool.Application.Compendium.Queries.ListSourceCredits;
using GreenDonut;
using Mediator;

namespace DmTool.Server.GraphQL.Compendium;

internal static class SourceCreditDataLoaders
{
    [DataLoader(ServiceScope = DataLoaderServiceScope.OriginalScope)]
    public static async Task<IReadOnlyDictionary<SourceCreditsKey, SourceCreditModel>> GetSourceCreditsAsync(
        IReadOnlyList<SourceCreditsKey> keys, IMediator mediator, CancellationToken cancellationToken)
    {
        var credits = new Dictionary<SourceCreditsKey, SourceCreditModel>();
        foreach (var group in keys.GroupBy(key => key.Locale))
        {
            var found = await mediator.Send(
                new ListSourceCreditsQuery([.. group.Select(key => key.Source)], group.Key), cancellationToken);
            foreach (var credit in found)
            {
                credits[new SourceCreditsKey(credit.Key, group.Key)] = SourceCreditModel.From(credit);
            }
        }

        return credits;
    }
}
