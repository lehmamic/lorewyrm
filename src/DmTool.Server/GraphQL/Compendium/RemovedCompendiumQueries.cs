using DmTool.Application.Compendium.Queries.GetCompendiumReferences;
using DmTool.Application.Compendium.Queries.ListRemovedCompendium;
using Mediator;

namespace DmTool.Server.GraphQL.Compendium;

[ExtendObjectType<Query>]
internal static partial class RemovedCompendiumQueries
{
    [GraphQLDescription(
        "The removed entries, removed layers and retired packs with the number of objects that use them. Only for administrators.")]
    public static async Task<RemovedCompendiumModel> GetRemovedCompendiumAsync(
        [Service] IMediator mediator, CancellationToken cancellationToken, string locale = "en") =>
        RemovedCompendiumModel.From(await mediator.Send(new ListRemovedCompendiumQuery(locale), cancellationToken));

    [GraphQLDescription(
        "The objects that use a removed entry (entryId), a removed layer (entryId and packId) or a retired pack (packId). "
        + "Null when it is not removed. Only for administrators.")]
    public static async Task<CompendiumReferencesModel?> GetCompendiumReferencesAsync(
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        string? entryId = null,
        [GraphQLDescription("The id in the manifest of the pack.")] string? packId = null,
        string locale = "en") =>
        await mediator.Send(new GetCompendiumReferencesQuery(entryId, packId, locale), cancellationToken) is { } references
            ? CompendiumReferencesModel.From(references)
            : null;
}
