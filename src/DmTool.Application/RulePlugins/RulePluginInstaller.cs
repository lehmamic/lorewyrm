using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Application.Migrations;
using DmTool.Application.Packages;
using DmTool.Application.RulePlugins.Commands.InstallRulePlugin;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using NodaTime;

namespace DmTool.Application.RulePlugins;

public sealed class RulePluginInstaller(
    IRulePluginRepository plugins,
    MigrationRuns migrationRuns,
    FacetRefresh facets,
    SupersededRulePlugins superseded,
    IClock clock)
{
    internal async Task<RulePluginInstallation> PrepareAsync(
        InstallRulePluginCommand command, CancellationToken cancellationToken)
    {
        var (manifest, canRun, problems) = InstallRulePluginValidator.Validate(command);
        var installation = new RulePluginInstallation(manifest, canRun, problems);
        if (manifest is null)
        {
            return installation;
        }

        var id = RulePluginId.For(manifest.SystemId, manifest.Version);
        if (await plugins.FindByIdAsync(id, cancellationToken) is { } installed)
        {
            installation = installation with { Installed = installed };
            if (installed.HasSameContent(command.Manifest, command.Script, command.Pack))
            {
                return installation;
            }

            return manifest.Version.IsDevelopment
                ? installation with { ReplacesContent = true }
                : installation with
                {
                    Conflict = $"The rule plugin {id} is already installed with other content. Publish a new version instead.",
                };
        }

        if (await plugins.FindRemovedAsync(id, cancellationToken) is not { } removed)
        {
            return installation;
        }

        if (removed.HasSameContent(command.Manifest, command.Script, command.Pack))
        {
            return installation with { Removed = removed };
        }

        return manifest.Version.IsDevelopment
            ? installation
            : installation with
            {
                Conflict = $"The rule plugin {id} was installed with other content and "
                    + (removed.ReplacedBy is { } newer ? $"replaced by {newer}. " : "deleted. ")
                    + "Publish a new version instead.",
            };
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

        var cause = new ReplacementCause(manifest.SystemId.Value, manifest.Version.Value);
        if (installation.Removed is { } removed)
        {
            await migrationRuns.EnsureForReplacementsAsync(manifest.SystemId, cause, cancellationToken);
            await facets.RunAsync(manifest.SystemId, cancellationToken);
            return new InstallRulePluginResponse(removed.Id.Value, Plugin: null, Installed: false);
        }

        var isUnchanged = installation is { Installed: not null, ReplacesContent: false };
        var plugin = isUnchanged
            ? installation.Installed!
            : RulePlugin.Install(manifest, command.Manifest, command.Script, command.Pack, clock.GetCurrentInstant());
        if (installation.ReplacesContent)
        {
            await plugins.ReplaceAsync(plugin, cancellationToken);
        }
        else if (!isUnchanged)
        {
            await plugins.AddAsync(plugin, cancellationToken);
        }

        await migrationRuns.EnsureForReplacementsAsync(manifest.SystemId, cause, cancellationToken);
        await migrationRuns.EnsureForInstallAsync(plugin, cancellationToken);
        await superseded.RemovePrereleasesAsync(plugin, cancellationToken);
        await facets.RunAsync(manifest.SystemId, cancellationToken);

        return new InstallRulePluginResponse(plugin.Id.Value, plugin.ToResponse(), Installed: !isUnchanged);
    }
}
