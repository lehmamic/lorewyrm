using DmTool.Domain.RulePlugins;

namespace DmTool.Application.RulePlugins;

internal sealed record RulePluginInstallation(
    PluginManifest? Manifest,
    bool CanRun,
    IReadOnlyList<string> Problems,
    RulePlugin? Installed = null,
    bool ReplacesContent = false,
    RemovedRulePlugin? Removed = null,
    string? Conflict = null);
