using DmTool.Application.Compendium.Queries.GetContentPackRetirement;
using DmTool.Application.Compendium.Queries.ListContentPacks;
using Mediator;

namespace DmTool.Server.GraphQL.Compendium;

[ExtendObjectType<Query>]
internal static partial class ContentPackQueries
{
    [GraphQLDescription("The installed content packs. Only for administrators.")]
    public static async Task<IReadOnlyList<ContentPackModel>> GetContentPacksAsync(
        [Service] IMediator mediator, CancellationToken cancellationToken, string locale = "en") =>
        [.. (await mediator.Send(new ListContentPacksQuery(locale), cancellationToken)).Select(ContentPackModel.From)];

    [GraphQLDescription("What retiring a content pack takes away. Null for a pack that cannot be retired. Only for administrators.")]
    public static async Task<ContentPackRetirementModel?> GetContentPackRetirementAsync(
        [ID("ContentPack")] string id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        await mediator.Send(new GetContentPackRetirementQuery(id), cancellationToken) is { } retirement
            ? ContentPackRetirementModel.From(retirement)
            : null;
}
