using DmTool.Application.Compendium.Queries.GetEntryRelations;
using GreenDonut;
using Mediator;

namespace DmTool.Server.GraphQL.Compendium;

internal static class EntryRelationDataLoaders
{
    [DataLoader(ServiceScope = DataLoaderServiceScope.OriginalScope)]
    public static async Task<IReadOnlyDictionary<EntryRelationsKey, IReadOnlyList<EntryRelationModel>>> GetEntryRelationsAsync(
        IReadOnlyList<EntryRelationsKey> keys, IMediator mediator, CancellationToken cancellationToken)
    {
        var relations = new Dictionary<EntryRelationsKey, IReadOnlyList<EntryRelationModel>>();
        foreach (var group in keys.GroupBy(key => key with { EntryId = string.Empty }))
        {
            foreach (var batch in group.Chunk(GetEntryRelationsQuery.MaxIds))
            {
                var responses = await mediator.Send(
                    new GetEntryRelationsQuery(
                        [.. batch.Select(key => key.EntryId)],
                        group.Key.Locale,
                        group.Key.CampaignId,
                        group.Key.Scope,
                        group.Key.PreferredSource),
                    cancellationToken);
                foreach (var response in responses)
                {
                    relations[group.Key with { EntryId = response.EntryId }] = [.. response.Relations.Select(EntryRelationModel.From)];
                }
            }
        }

        return relations;
    }
}
