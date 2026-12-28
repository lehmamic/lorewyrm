using DmTool.Application.Cleanup.Queries.GetOrphanedImages;
using DmTool.Application.Cleanup.Queries.ListRulePluginVersions;
using Mediator;

namespace DmTool.Server.GraphQL.Cleanup;

[ExtendObjectType<Query>]
internal static partial class CleanupQueries
{
    [GraphQLDescription("All installed versions of rule plugins and what uses them. Only for administrators.")]
    public static async Task<IReadOnlyList<RulePluginVersionModel>> GetRulePluginVersionsAsync(
        [Service] IMediator mediator, CancellationToken cancellationToken, string locale = "en") =>
        [
            .. (await mediator.Send(new ListRulePluginVersionsQuery(locale), cancellationToken))
                .Select(RulePluginVersionModel.From),
        ];

    [GraphQLDescription("The images that nothing uses. Only for administrators.")]
    public static async Task<OrphanedImagesModel> GetOrphanedImagesAsync(
        [Service] IMediator mediator, CancellationToken cancellationToken) =>
        OrphanedImagesModel.From(await mediator.Send(new GetOrphanedImagesQuery(), cancellationToken));
}
