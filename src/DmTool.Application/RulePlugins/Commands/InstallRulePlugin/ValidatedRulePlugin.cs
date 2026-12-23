using DmTool.Domain.RulePlugins;

namespace DmTool.Application.RulePlugins.Commands.InstallRulePlugin;

internal sealed record ValidatedRulePlugin(PluginManifest? Manifest, bool CanRun, IReadOnlyList<string> Problems);
