using DmTool.Application.Statblocks.Queries.DescribeStatblocks;
using DmTool.Domain.Statblocks;
using GreenDonut;
using Mediator;

namespace DmTool.Server.GraphQL.Statblocks;

internal static class StatblockDataLoaders
{
    [DataLoader(ServiceScope = DataLoaderServiceScope.OriginalScope)]
    public static async Task<IReadOnlyDictionary<StatblockViewKey, StatblockViewModel>> GetStatblockViewAsync(
        IReadOnlyList<StatblockViewKey> keys, IMediator mediator, CancellationToken cancellationToken)
    {
        var views = new Dictionary<StatblockViewKey, StatblockViewModel>();
        foreach (var group in keys.GroupBy(key => key.Locale, StringComparer.Ordinal))
        {
            var query = new DescribeStatblocksQuery([.. group.Select(key => key.Id)], group.Key);
            foreach (var view in await mediator.Send(query, cancellationToken))
            {
                views[new StatblockViewKey(StatblockId.From(view.Statblock.Id), group.Key)] = StatblockViewModel.From(view);
            }
        }

        return views;
    }
}
