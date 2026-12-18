namespace DmTool.Application.RulePlugins.Commands.InstallRulePlugin;

public sealed class RulePluginRejectedException(IReadOnlyList<string> problems)
    : Exception($"The rule plugin cannot be installed: {string.Join("; ", problems)}.")
{
    public IReadOnlyList<string> Problems { get; } = problems;
}
