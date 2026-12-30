using DmTool.Application.RulePlugins.Queries.ListReplacedEntries;
using DmTool.Server.GraphQL.Migrations;
using Mediator;

namespace DmTool.Server.GraphQL.RulePlugins;

[ExtendObjectType<RulePluginModel>]
internal static partial class RulePluginExtensions
{
    [GraphQLDescription("The former ids of entries and the entries they lead to with this plugin, from its pack and the compendium.")]
    public static async Task<IReadOnlyList<EntryReplacementModel>> GetReplacedEntriesAsync(
        [Parent] RulePluginModel plugin, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [
            .. (await mediator.Send(new ListReplacedEntriesQuery(plugin.SystemId, plugin.Version), cancellationToken))
                .Select(pair => new EntryReplacementModel(pair.From, pair.To)),
        ];

    [GraphQLDescription(
        "Names of values from the content packs of the system, as JSON in the shape of `values` of the plugin's pack.json; "
        + "the plugin's own names win.")]
    public static Task<string> GetPackValuesAsync(
        [Parent] RulePluginModel plugin, IPackValuesBySystemDataLoader loader, CancellationToken cancellationToken) =>
        loader.LoadRequiredAsync(plugin.SystemId, cancellationToken);
}
