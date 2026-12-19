using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.RulePlugins;
using Mediator;

namespace DmTool.Application.RulePlugins.Queries.GetRulePlugin;

[AllowWithoutResourceAuthorization("The installed rule plugins are the same public list for everyone.")]
public sealed class GetRulePluginQueryHandler(IRulePluginRepository plugins)
    : IQueryHandler<GetRulePluginQuery, RulePluginResponse?>
{
    public async ValueTask<RulePluginResponse?> Handle(GetRulePluginQuery query, CancellationToken cancellationToken) =>
        RulePluginId.TryFrom($"{query.SystemId}@{query.Version}", out var id)
            ? (await plugins.FindByIdAsync(id, cancellationToken))?.ToResponse()
            : null;
}
