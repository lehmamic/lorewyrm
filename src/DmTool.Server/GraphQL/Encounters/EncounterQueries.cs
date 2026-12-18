using DmTool.Domain.Encounters;
using Mediator;

namespace DmTool.Server.GraphQL.Encounters;

[ExtendObjectType<Query>]
internal static partial class EncounterQueries
{
    public static Task<EncounterModel?> GetEncounterAsync(
        [ID("Encounter")] EncounterId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        EncounterNode.GetEncounterAsync(id, mediator, cancellationToken);
}
