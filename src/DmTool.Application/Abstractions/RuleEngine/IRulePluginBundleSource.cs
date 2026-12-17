namespace DmTool.Application.Abstractions.RuleEngine;

public interface IRulePluginBundleSource
{
    Task<IReadOnlyList<RulePluginBundle>> ListAsync(CancellationToken cancellationToken);
}
