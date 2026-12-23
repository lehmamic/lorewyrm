using DmTool.Domain.RulePlugins;

namespace DmTool.Application.RulePlugins;

public sealed record ClientRulePlugin(RulePlugin? Latest, RulePlugin? ForClient)
{
    public bool NeedsClientUpdate => Latest is not null && ForClient is null;

    public static ClientRulePlugin Resolve(
        PluginUpdatePolicy updates, IReadOnlyList<RulePlugin> installed, int pinnedMajor, PluginCompatibility? client) =>
        new(
            updates.Resolve(installed, pinnedMajor),
            updates.Resolve(installed, pinnedMajor, client));
}
