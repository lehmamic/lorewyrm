namespace DmTool.Application.RulePlugins;

public sealed record InstallRulePluginResponse(string PluginId, RulePluginResponse? Plugin, bool Installed);
