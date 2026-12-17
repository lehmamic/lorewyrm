using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.RulePlugins.Queries.ListRulePlugins;

[AllowWithoutResourceAuthorization("The installed rule plugins are the same public list for everyone.")]
public sealed class ListRulePluginsQueryHandler(IRulePluginRepository plugins)
    : IQueryHandler<ListRulePluginsQuery, IReadOnlyList<RulePluginResponse>>
{
    public async ValueTask<IReadOnlyList<RulePluginResponse>> Handle(
        ListRulePluginsQuery query, CancellationToken cancellationToken) =>
        [
            .. (await plugins.ListAsync(cancellationToken))
                .OrderBy(plugin => plugin.Manifest.SystemId.Value, StringComparer.Ordinal)
                .ThenBy(plugin => plugin.Manifest.Version)
                .Select(plugin => plugin.ToResponse()),
        ];
}
