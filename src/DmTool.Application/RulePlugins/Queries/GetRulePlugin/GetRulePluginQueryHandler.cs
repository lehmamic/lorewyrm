using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using Mediator;

namespace DmTool.Application.RulePlugins.Queries.GetRulePlugin;

[AllowWithoutResourceAuthorization("The installed rule plugins are the same public list for everyone.")]
public sealed class GetRulePluginQueryHandler(IRulePluginRepository plugins, PluginUpdatePolicy updates)
    : IQueryHandler<GetRulePluginQuery, RulePluginResponse?>
{
    public async ValueTask<RulePluginResponse?> Handle(GetRulePluginQuery query, CancellationToken cancellationToken)
    {
        if (!RuleSystemId.TryFrom(query.SystemId, out var systemId) || !PluginVersion.TryFrom(query.Version, out var version))
        {
            return null;
        }

        var id = RulePluginId.For(systemId, version);
        if (await plugins.FindByIdAsync(id, cancellationToken) is { } plugin)
        {
            return plugin.ToResponse();
        }

        if (await plugins.FindRemovedAsync(id, cancellationToken) is null)
        {
            return null;
        }

        var installed = await plugins.ListBySystemAsync(systemId, cancellationToken);
        var current = updates.Resolve(installed, version.MajorLine, query.Client)
            ?? updates.Resolve(installed, version.MajorLine);

        return current?.ToResponse();
    }
}
