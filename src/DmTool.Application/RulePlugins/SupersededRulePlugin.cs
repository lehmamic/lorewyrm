using DmTool.Domain.RulePlugins;

namespace DmTool.Application.RulePlugins;

internal sealed record SupersededRulePlugin(
    RulePluginReplacement Replacement, SupersededPluginState State, string? StudioVersion);
