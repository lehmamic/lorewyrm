using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Abstractions.Persistence;

public interface IRulePluginRepository
{
    Task<RulePlugin?> FindByIdAsync(RulePluginId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<RulePlugin>> ListAsync(CancellationToken cancellationToken);

    Task<IReadOnlyList<RulePlugin>> ListBySystemAsync(RuleSystemId systemId, CancellationToken cancellationToken);

    Task<IReadOnlyList<InstalledRulePlugin>> ListInstalledAsync(CancellationToken cancellationToken);

    Task AddAsync(RulePlugin plugin, CancellationToken cancellationToken);

    Task ReplaceAsync(RulePlugin plugin, CancellationToken cancellationToken);

    Task<RemovedRulePlugin?> FindRemovedAsync(RulePluginId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<RemovedRulePlugin>> ListRemovedWithClaimsAsync(
        RuleSystemId systemId, CancellationToken cancellationToken);

    Task RemoveAsync(RemovedRulePlugin removed, CancellationToken cancellationToken);

    Task RestoreAsync(RulePlugin plugin, CancellationToken cancellationToken);
}
