using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Packages;
using DmTool.Application.RulePlugins.Commands.InstallRulePlugin;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using Mediator;
using Microsoft.Extensions.Logging;

namespace DmTool.Application.RulePlugins.Commands.InstallBundledRulePlugins;

[AllowWithoutResourceAuthorization("Installs only the bundles of the folder the server is started with, at start and without a user; it takes no content.")]
public sealed partial class InstallBundledRulePluginsCommandHandler(
    IRulePluginBundleSource bundles,
    RulePluginInstaller installer,
    PluginCompendium compendium,
    IRulePluginRepository plugins,
    PluginUpdatePolicy updates,
    ContentPackWriteLock writeLock,
    ILogger<InstallBundledRulePluginsCommandHandler> logger)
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
                await InstallAsync(bundle, cancellationToken);
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                LogInstallFailed(exception, bundle.Name);
            }
        }

        return new InstallBundledRulePluginsResponse(available.Count);
    }

    private async Task InstallAsync(RulePluginBundle bundle, CancellationToken cancellationToken)
    {
        using var held = await writeLock.AcquireAsync(cancellationToken);
        var install = new InstallRulePluginCommand(bundle.Manifest, bundle.Script, bundle.Pack);
        var brought = await ImportCompendiumAsync(bundle, install, cancellationToken);

        var result = await installer.InstallAsync(install, cancellationToken);
        LogInstalled(result.PluginId, result.Installed);
        if (brought is { } compendiumOfVersion)
        {
            await compendium.UpdateOwnershipAsync(compendiumOfVersion.SystemId, compendiumOfVersion.Packs, cancellationToken);
        }
    }

    private async Task<(RuleSystemId SystemId, IReadOnlyList<ContentPackImport> Packs)?> ImportCompendiumAsync(
        RulePluginBundle bundle, InstallRulePluginCommand install, CancellationToken cancellationToken)
    {
        var plugin = await installer.PrepareAsync(install, cancellationToken);
        if (plugin.Removed is not null)
        {
            return null;
        }

        var (prepared, packProblems) = await compendium.PrepareAsync(bundle.Compendium, plugin.Manifest?.SystemId, cancellationToken);
        string[] problems = [.. plugin.Problems, .. packProblems];
        if (problems.Length > 0 || plugin.Manifest is not { } manifest)
        {
            throw new PackageRejectedException(problems);
        }

        var installed = await plugins.ListBySystemAsync(manifest.SystemId, cancellationToken);
        var bringsCompendium = updates.BringsCompendium(manifest.Version, installed);
        var kept = bringsCompendium ? prepared.Where(HasHigherPackInstalled).ToArray() : [];
        ContentPackImport[] imports = [.. prepared.Except(kept)];

        var findings = await compendium.CheckAcrossPacksAsync(
            manifest, bundle.Pack, imports, bringsCompendium, cancellationToken);
        if (findings.Problems.Count > 0)
        {
            throw new PackageRejectedException(findings.Problems);
        }

        if (!bringsCompendium)
        {
            if (prepared.Count > 0)
            {
                LogSkipped(manifest.SystemId.Value, manifest.Version.Value, prepared.Count);
            }

            return null;
        }

        string[] conflicts = [.. imports.Select(import => import.Conflict).Prepend(plugin.Conflict).OfType<string>()];
        if (conflicts.Length > 0)
        {
            throw new PackageConflictException(conflicts);
        }

        foreach (var import in kept)
        {
            LogKept(manifest.SystemId.Value, import.Response.PackId, import.Response.Version, import.Installed!.Version);
        }

        await compendium.ApplyAsync(imports, cancellationToken);
        foreach (var warning in findings.Warnings)
        {
            LogWarned(manifest.SystemId.Value, warning);
        }

        foreach (var import in imports.Select(import => import.Response))
        {
            LogImported(
                manifest.SystemId.Value, import.PackId, import.Version, import.Status,
                import.Added, import.Changed, import.Unchanged, import.Removed);
            foreach (var warning in import.Warnings)
            {
                LogWarned(manifest.SystemId.Value, warning);
            }
        }

        return (manifest.SystemId, prepared);
    }

    private bool HasHigherPackInstalled(ContentPackImport import) =>
        import.Installed is { Origin: PackOrigin.Plugin } installed
        && PluginVersion.TryFrom(installed.Version, out var installedVersion)
        && PluginVersion.TryFrom(import.Parsed.Pack.Version, out var bundledVersion)
        && updates.Accepts(installedVersion)
        && installedVersion > bundledVersion;

    [LoggerMessage(Level = LogLevel.Information, Message = "Rule plugin {PluginId}: installed {Installed}.")]
    private partial void LogInstalled(string pluginId, bool installed);

    [LoggerMessage(
        Level = LogLevel.Information,
        Message = "Rule plugin {SystemId}: content pack {PackId} {Version}: {Status} ({Added} added, {Changed} changed, {Unchanged} unchanged, {Removed} removed).")]
    private partial void LogImported(
        string systemId, string packId, string version, ImportStatus status, int added, int changed, int unchanged, int removed);

    [LoggerMessage(
        Level = LogLevel.Information,
        Message = "Rule plugin {SystemId} {Version}: {Packs} compendium pack(s) not imported, it is not the highest version this server chooses.")]
    private partial void LogSkipped(string systemId, string version, int packs);

    [LoggerMessage(
        Level = LogLevel.Information,
        Message = "Rule plugin {SystemId}: content pack {PackId} {Version} not imported, {InstalledVersion} is installed and higher.")]
    private partial void LogKept(string systemId, string packId, string version, string installedVersion);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Rule plugin {SystemId}: {Warning}")]
    private partial void LogWarned(string systemId, string warning);

    [LoggerMessage(Level = LogLevel.Error, Message = "The bundled rule plugin {Bundle} could not be installed.")]
    private partial void LogInstallFailed(Exception exception, string bundle);
}
