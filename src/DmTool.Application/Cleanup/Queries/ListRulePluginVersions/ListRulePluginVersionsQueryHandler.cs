using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.RulePlugins;
using Mediator;

namespace DmTool.Application.Cleanup.Queries.ListRulePluginVersions;

public sealed class ListRulePluginVersionsQueryHandler(
    IRulePluginRepository plugins, RulePluginUsage usage, PluginUpdatePolicy updates, IAuthorizationPolicy policy)
    : IQueryHandler<ListRulePluginVersionsQuery, IReadOnlyList<RulePluginVersionResponse>>
{
    public async ValueTask<IReadOnlyList<RulePluginVersionResponse>> Handle(
        ListRulePluginVersionsQuery query, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        var installed = await plugins.ListAsync(cancellationToken);
        var used = await usage.LoadAsync(cancellationToken);
        var systems = new InstalledRuleSystems(installed, updates);
        return
        [
            .. installed
                .OrderBy(plugin => systems.NameIn(plugin.Manifest.SystemId, query.Locale), StringComparer.OrdinalIgnoreCase)
                .ThenBy(plugin => plugin.Manifest.SystemId.Value, StringComparer.Ordinal)
                .ThenByDescending(plugin => plugin.Manifest.Version)
                .Select(plugin => new RulePluginVersionResponse(
                    plugin.Id.Value,
                    plugin.Manifest.SystemId.Value,
                    plugin.Manifest.NameIn(query.Locale),
                    plugin.Manifest.Version.Value,
                    plugin.Manifest.Api.Value,
                    plugin.Manifest.Languages,
                    plugin.Manifest.License,
                    systems.ActiveOf(plugin.Manifest.SystemId)?.Id == plugin.Id,
                    plugin.InstalledAt,
                    used.CampaignsOn(plugin),
                    used.UseOf(plugin, installed))),
        ];
    }
}
