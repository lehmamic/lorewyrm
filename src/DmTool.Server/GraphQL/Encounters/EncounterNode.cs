using DmTool.Application.Authorization;
using DmTool.Application.Encounters.Queries.GetEncounter;
using DmTool.Domain.Encounters;
using Mediator;

namespace DmTool.Server.GraphQL.Encounters;

[Node]
[ObjectType<EncounterModel>]
internal static partial class EncounterNode
{
    [NodeResolver]
    public static async Task<EncounterModel?> GetEncounterAsync(
        EncounterId id, [Service] IMediator mediator, CancellationToken cancellationToken)
    {
        try
        {
            return EncounterModel.From(await mediator.Send(new GetEncounterQuery(id), cancellationToken));
        }
        catch (ResourceNotFoundException)
        {
            return null;
        }
    }

    public static async Task<EncounterRatingModel?> GetRatingAsync(
        [Parent] EncounterModel encounter,
        IEncounterRatingDataLoader ratings,
        CancellationToken cancellationToken,
        string locale = "en") =>
        await ratings.LoadAsync(new EncounterRatingKey(encounter.Id, locale), cancellationToken);
}
