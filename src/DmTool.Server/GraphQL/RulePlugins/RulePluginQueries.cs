using DmTool.Application.RulePlugins.Queries.ListRulePlugins;
using Mediator;

namespace DmTool.Server.GraphQL.RulePlugins;

[ExtendObjectType<Query>]
internal static partial class RulePluginQueries
{
    public static async Task<IReadOnlyList<RulePluginModel>> GetRulePluginsAsync(
        [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListRulePluginsQuery(), cancellationToken)).Select(RulePluginModel.From)];
}
