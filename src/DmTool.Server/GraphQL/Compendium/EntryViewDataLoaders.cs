using DmTool.Application.Compendium.Queries.GetEntryViews;
using GreenDonut;
using Mediator;

namespace DmTool.Server.GraphQL.Compendium;

internal static class EntryViewDataLoaders
{
    [DataLoader(ServiceScope = DataLoaderServiceScope.OriginalScope)]
    public static async Task<IReadOnlyDictionary<EntryViewsKey, IReadOnlyDictionary<string, string>>> GetEntryViewsAsync(
        IReadOnlyList<EntryViewsKey> keys, IMediator mediator, CancellationToken cancellationToken)
    {
        var views = new Dictionary<EntryViewsKey, IReadOnlyDictionary<string, string>>();
        foreach (var key in keys)
        {
            views[key] = (await mediator.Send(new GetEntryViewsQuery(key.SystemId, key.CampaignId), cancellationToken))
                .ToDictionary(view => view.EntryType, view => view.View, StringComparer.Ordinal);
        }

        return views;
    }
}
