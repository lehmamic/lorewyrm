using Mediator;

namespace DmTool.Application.RulePlugins.Commands.InstallRulePlugin;

public sealed record InstallRulePluginCommand(string Manifest, string Script, string Pack) : ICommand<InstallRulePluginResponse>;
