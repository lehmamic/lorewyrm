using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.RulePlugins.Commands.InstallRulePlugin;
using Mediator;
using Microsoft.Extensions.Logging;

namespace DmTool.Application.RulePlugins.Commands.InstallBundledRulePlugins;

[AllowWithoutResourceAuthorization("Installs only the bundles the server ships with, at start and without a user; it takes no content.")]
public sealed partial class InstallBundledRulePluginsCommandHandler(
    IRulePluginBundleSource bundles, RulePluginInstaller installer, ILogger<InstallBundledRulePluginsCommandHandler> logger)
    : ICommandHandler<InstallBundledRulePluginsCommand, InstallBundledRulePluginsResponse>
{
    public async ValueTask<InstallBundledRulePluginsResponse> Handle(
        InstallBundledRulePluginsCommand command, CancellationToken cancellationToken)
    {
        var available = await bundles.ListAsync(cancellationToken);

        foreach (var bundle in available)
        {
            try
            {
                var result = await installer.InstallAsync(
                    new InstallRulePluginCommand(bundle.Manifest, bundle.Script, bundle.Pack), cancellationToken);
                LogInstalled(result.Plugin.Id, result.Installed);
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                LogInstallFailed(exception, bundle.Name);
            }
        }

        return new InstallBundledRulePluginsResponse(available.Count);
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Rule plugin {PluginId}: installed {Installed}.")]
    private partial void LogInstalled(string pluginId, bool installed);

    [LoggerMessage(Level = LogLevel.Error, Message = "The bundled rule plugin {Bundle} could not be installed.")]
    private partial void LogInstallFailed(Exception exception, string bundle);
}
