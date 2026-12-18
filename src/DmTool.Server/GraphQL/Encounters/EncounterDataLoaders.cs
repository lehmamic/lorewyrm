using DmTool.Application.Encounters.Queries.RateEncounters;
using DmTool.Domain.Encounters;
using GreenDonut;
using Mediator;

namespace DmTool.Server.GraphQL.Encounters;

internal static class EncounterDataLoaders
{
    [DataLoader(ServiceScope = DataLoaderServiceScope.OriginalScope)]
    public static async Task<IReadOnlyDictionary<EncounterRatingKey, EncounterRatingModel>> GetEncounterRatingAsync(
        IReadOnlyList<EncounterRatingKey> keys, IMediator mediator, CancellationToken cancellationToken)
    {
        var ratings = new Dictionary<EncounterRatingKey, EncounterRatingModel>();
        foreach (var group in keys.GroupBy(key => key.Locale, StringComparer.Ordinal))
        {
            var query = new RateEncountersQuery([.. group.Select(key => key.Id)], group.Key);
            foreach (var rating in await mediator.Send(query, cancellationToken))
            {
                ratings[new EncounterRatingKey(EncounterId.From(rating.EncounterId), group.Key)] =
                    EncounterRatingModel.From(rating);
            }
        }

        return ratings;
    }
}
