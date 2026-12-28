using DmTool.Application.Compendium.Queries.GetEntryViews;
using GreenDonut;
using Mediator;

namespace DmTool.Server.GraphQL.Compendium;

internal static class EntryViewDataLoaders
{
    [DataLoader(ServiceScope = DataLoaderServiceScope.OriginalScope)]
    public static async Task<IReadOnlyDictionary<EntryViewsKey, EntryViewsModel>> GetEntryViewsAsync(
        IReadOnlyList<EntryViewsKey> keys, IMediator mediator, CancellationToken cancellationToken)
    {
        var views = new Dictionary<EntryViewsKey, EntryViewsModel>();
        foreach (var key in keys)
        {
            var response = await mediator.Send(new GetEntryViewsQuery(key.SystemId, key.CampaignId), cancellationToken);
            views[key] = new EntryViewsModel(
                response.Views.ToDictionary(view => view.EntryType, view => view.View, StringComparer.Ordinal),
                response.Theme,
                response.TypeDefinitions);
        }

        return views;
    }
}
