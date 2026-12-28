using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Cleanup.Queries.ListRulePluginVersions;

public sealed class ListRulePluginVersionsQueryHandler(
    IRulePluginRepository plugins, RulePluginUsage usage, IAuthorizationPolicy policy)
    : IQueryHandler<ListRulePluginVersionsQuery, IReadOnlyList<RulePluginVersionResponse>>
{
    public async ValueTask<IReadOnlyList<RulePluginVersionResponse>> Handle(
        ListRulePluginVersionsQuery query, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        var installed = await plugins.ListAsync(cancellationToken);
        var used = await usage.LoadAsync(cancellationToken);
        return
        [
            .. installed
                .OrderBy(plugin => plugin.Manifest.NameIn(query.Locale), StringComparer.OrdinalIgnoreCase)
                .ThenBy(plugin => plugin.Manifest.SystemId.Value, StringComparer.Ordinal)
                .ThenByDescending(plugin => plugin.Manifest.Version)
                .Select(plugin => new RulePluginVersionResponse(
                    plugin.Id.Value,
                    plugin.Manifest.NameIn(query.Locale),
                    plugin.Manifest.Version.Value,
                    plugin.InstalledAt,
                    used.CampaignsOn(plugin),
                    used.UseOf(plugin, installed))),
        ];
    }
}
