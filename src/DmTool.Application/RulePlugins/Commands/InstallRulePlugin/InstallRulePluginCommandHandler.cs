using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.RulePlugins;
using Mediator;
using NodaTime;

namespace DmTool.Application.RulePlugins.Commands.InstallRulePlugin;

[AllowWithoutResourceAuthorization("Only the server installs the rule plugins it ships with; no user reaches this command.")]
public sealed class InstallRulePluginCommandHandler(IRulePluginRepository plugins, IClock clock)
    : ICommandHandler<InstallRulePluginCommand, InstallRulePluginResponse>
{
    public async ValueTask<InstallRulePluginResponse> Handle(
        InstallRulePluginCommand command, CancellationToken cancellationToken)
    {
        var manifest = InstallRulePluginValidator.Validate(command);
        var id = RulePluginId.For(manifest.SystemId, manifest.Version);

        if (await plugins.FindByIdAsync(id, cancellationToken) is { } installed)
        {
            installed.EnsureSameContent(command.Manifest, command.Script, command.Pack);
            return new InstallRulePluginResponse(installed.ToResponse(), Installed: false);
        }

        var plugin = RulePlugin.Install(manifest, command.Manifest, command.Script, command.Pack, clock.GetCurrentInstant());
        await plugins.AddAsync(plugin, cancellationToken);

        return new InstallRulePluginResponse(plugin.ToResponse(), Installed: true);
    }
}
