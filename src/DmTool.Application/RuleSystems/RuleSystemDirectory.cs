using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.RuleSystems;

public sealed class RuleSystemDirectory(IRulePluginRepository plugins)
{
    public async Task<InstalledRuleSystems> LoadAsync(CancellationToken cancellationToken) =>
        new(await plugins.ListAsync(cancellationToken));
}
