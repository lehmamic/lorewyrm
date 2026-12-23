using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Packages;
using DmTool.Application.RulePlugins.Commands.InstallRulePlugin;
using DmTool.Domain.RulePlugins;
using NodaTime;

namespace DmTool.Application.RulePlugins;

public sealed class RulePluginInstaller(IRulePluginRepository plugins, IClock clock)
{
    internal async Task<RulePluginInstallation> PrepareAsync(
        InstallRulePluginCommand command, CancellationToken cancellationToken)
    {
        var (manifest, canRun, problems) = InstallRulePluginValidator.Validate(command);
        var installed = manifest is null
            ? null
            : await plugins.FindByIdAsync(RulePluginId.For(manifest.SystemId, manifest.Version), cancellationToken);
        var differs = installed?.HasSameContent(command.Manifest, command.Script, command.Pack) == false;
        var replaces = differs && installed!.Manifest.Version.IsDevelopment;
        var conflict = differs && !replaces
            ? $"The rule plugin {installed!.Id} is already installed with other content. Publish a new version instead."
            : null;

        return new RulePluginInstallation(manifest, canRun, problems, installed, replaces, conflict);
    }

    internal async Task<InstallRulePluginResponse> InstallAsync(
        InstallRulePluginCommand command, CancellationToken cancellationToken)
    {
        var installation = await PrepareAsync(command, cancellationToken);
        if (installation.Manifest is not { } manifest || installation.Problems.Count > 0)
        {
            throw new RulePluginRejectedException(installation.Problems);
        }

        if (installation.Conflict is { } conflict)
        {
            throw new PackageConflictException([conflict]);
        }

        if (installation is { Installed: { } installed, ReplacesContent: false })
        {
            return new InstallRulePluginResponse(installed.ToResponse(), Installed: false);
        }

        var plugin = RulePlugin.Install(manifest, command.Manifest, command.Script, command.Pack, clock.GetCurrentInstant());
        if (installation.ReplacesContent)
        {
            await plugins.ReplaceAsync(plugin, cancellationToken);
        }
        else
        {
            await plugins.AddAsync(plugin, cancellationToken);
        }

        return new InstallRulePluginResponse(plugin.ToResponse(), Installed: true);
    }
}
