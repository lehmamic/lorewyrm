using System.Text.Json;
using DmTool.Application.Abstractions.Packages;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Migrations;
using DmTool.Application.RulePlugins;
using DmTool.Application.RulePlugins.Commands.InstallRulePlugin;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using Mediator;
using NodaTime;

namespace DmTool.Application.Packages.Commands.UploadPackage;

public sealed class UploadPackageCommandHandler(
    IAuthorizationPolicy policy,
    IPackageArchiveReader archives,
    ContentPackImporter importer,
    PluginCompendium compendium,
    RulePluginInstaller installer,
    GoldenCaseRunner goldenCases,
    IRulePluginRepository plugins,
    PluginUpdatePolicy updates,
    MigrationTrial trial,
    IClock clock,
    ContentPackWriteLock writeLock,
    MigrationRuns migrationRuns,
    ISender sender)
    : ICommandHandler<UploadPackageCommand, UploadPackageResponse>
{
    private const string NoGoldenCases = "The package has no golden cases (golden.json), so the server could not test its rules.";

    public async ValueTask<UploadPackageResponse> Handle(UploadPackageCommand command, CancellationToken cancellationToken)
    {
        policy.EnsurePackagePublisher();

        using var held = await writeLock.AcquireAsync(cancellationToken);
        var content = await archives.ReadAsync(command.Archive, cancellationToken);

        return KindOf(content, command.ContentPacksOnly) == PackageKind.Plugin
            ? await UploadPluginAsync(content, command.DryRun, cancellationToken)
            : await UploadContentPackAsync(content, command.DryRun, cancellationToken);
    }

    private static PackageKind KindOf(PackageContent content, bool contentPacksOnly)
    {
        if (content.Script is not null)
        {
            if (contentPacksOnly)
            {
                throw Rejected("the archive is a rule plugin (system.js), this address takes content packs only");
            }

            return content.Manifest is not null
                ? PackageKind.Plugin
                : throw Rejected("the archive has a system.js but no manifest.json at its root");
        }

        if (content.Compendium.Count > 0)
        {
            throw Rejected("the archive has a compendium folder but no system.js, only a rule plugin brings compendium packs");
        }

        if (content.Pack is null)
        {
            throw Rejected(contentPacksOnly
                ? "the archive has no pack.json at its root"
                : "the archive has neither a system.js nor a pack.json at its root");
        }

        return IsWithoutManifest(content.Pack)
            ? throw Rejected("the pack.json has no manifest and there is no system.js, so this is neither a content pack nor a rule plugin")
            : PackageKind.ContentPack;
    }

    private static bool IsWithoutManifest(string pack)
    {
        try
        {
            using var document = JsonDocument.Parse(pack);
            return document.RootElement.ValueKind != JsonValueKind.Object || !document.RootElement.TryGetProperty("manifest", out _);
        }
        catch (JsonException)
        {
            return false;
        }
    }

    private async Task<UploadPackageResponse> UploadContentPackAsync(
        PackageContent content, bool dryRun, CancellationToken cancellationToken)
    {
        ContentPackImport import;
        try
        {
            import = await importer.PrepareAsync(
                new ImportContentPackCommand(content.Pack!, content.Images),
                rules: null,
                cancellationToken,
                replacesCleanedUpPack: true);
        }
        catch (ContentPackRejectedException exception)
        {
            throw new PackageRejectedException(exception.Problems);
        }

        if (import.Installed is { ComesWithPlugin: true } bundled)
        {
            throw Rejected(
                $"the content pack {bundled.Id} comes with the rule plugin {bundled.SystemId}, so it cannot be uploaded on its own. "
                + "Upload a new version of the plugin instead");
        }

        var findings = import.IsOfRetiredPack
            ? PackFindings.None
            : await importer.CheckAcrossPacksAsync(
                import.Parsed.Pack.SystemId,
                [.. import.PackEntries],
                new HashSet<ContentPackId> { import.Parsed.Pack.Id },
                includeInstalledPlugin: true,
                cancellationToken);
        EnsureAccepted(findings);
        EnsureNoConflicts([import.Conflict]);
        var overview = import.IsOfRetiredPack ? null : await importer.OverviewOfAsync(import, cancellationToken);

        if (!dryRun)
        {
            await importer.ApplyAsync(import, cancellationToken);
            await migrationRuns.EnsureForReplacementsAsync(
                import.Parsed.Pack.SystemId,
                new ReplacementCause(import.Parsed.Pack.Id.Value, import.Parsed.Pack.Version),
                cancellationToken);
        }

        var response = import.Response.Warned(findings.Warnings) with { Overview = overview };
        return new UploadPackageResponse(
            PackageKind.ContentPack,
            response.PackId,
            response.Version,
            response.Status,
            response.Warnings,
            new UploadPackageDetails(0, [response]));
    }

    private async Task<UploadPackageResponse> UploadPluginAsync(
        PackageContent content, bool dryRun, CancellationToken cancellationToken)
    {
        var install = new InstallRulePluginCommand(content.Manifest!, content.Script!, content.Pack ?? RulePluginBundle.EmptyPack);
        var plugin = await installer.PrepareAsync(install, cancellationToken);
        if (plugin is { Removed: { } removed, Manifest: { } replaced, Problems.Count: 0 })
        {
            return new UploadPackageResponse(
                PackageKind.Plugin,
                replaced.SystemId.Value,
                replaced.Version.Value,
                ImportStatus.Unchanged,
                [ReplacedWarning(removed, content)],
                new UploadPackageDetails(0, []));
        }

        var problems = plugin.Problems.ToList();

        var (prepared, packProblems) = await compendium.PrepareAsync(content.Compendium, plugin.Manifest?.SystemId, cancellationToken);
        var golden = await RunGoldenCasesAsync(plugin, install, content.GoldenCases, prepared, cancellationToken);
        problems.AddRange(golden.Problems);
        problems.AddRange(packProblems);

        if (problems.Count > 0 || plugin.Manifest is not { } manifest)
        {
            throw new PackageRejectedException(problems);
        }

        var installed = await plugins.ListBySystemAsync(manifest.SystemId, cancellationToken);
        var bringsCompendium = updates.BringsCompendium(manifest.Version, installed);
        IReadOnlyList<ContentPackImport> imports = bringsCompendium ? prepared : [];
        var findings = await compendium.CheckAcrossPacksAsync(
            manifest, install.Pack, prepared, bringsCompendium, cancellationToken);
        EnsureAccepted(findings);
        EnsureNoConflicts([plugin.Conflict, .. imports.Select(import => import.Conflict)]);

        var warnings = Warnings(manifest, installed, golden.Cases, skippedPacks: prepared.Count - imports.Count);

        MigrationTrialResponse? migration = null;
        IReadOnlyList<PackOverviewResponse>? installedPacks = null;
        if (dryRun)
        {
            var uploaded = RulePlugin.Install(
                manifest, install.Manifest, install.Script, install.Pack, clock.GetCurrentInstant());
            migration = await trial.RunAsync(uploaded, imports, cancellationToken);
            installedPacks = await importer.OverviewsOfInstalledAsync(manifest.SystemId, install.Pack, prepared, cancellationToken);
        }
        else
        {
            await compendium.ApplyAsync(imports, cancellationToken);
            await sender.Send(install, cancellationToken);
            if (bringsCompendium)
            {
                await compendium.UpdateOwnershipAsync(manifest.SystemId, prepared, cancellationToken);
            }
        }

        return new UploadPackageResponse(
            PackageKind.Plugin,
            manifest.SystemId.Value,
            manifest.Version.Value,
            StatusOf(plugin, imports),
            [.. warnings, .. imports.SelectMany(import => import.Response.Warnings), .. findings.Warnings],
            new UploadPackageDetails(golden.Cases, [.. imports.Select(import => import.Response)], migration, installedPacks));
    }

    private static string ReplacedWarning(RemovedRulePlugin removed, PackageContent content)
    {
        var warning = removed.ReplacedBy is { } newer
            ? $"The rule plugin {removed.Id} was replaced by {newer}, so nothing was installed."
            : $"The rule plugin {removed.Id} was deleted by an administrator, so nothing was installed.";
        return content.Compendium.Count == 0
            ? warning
            : $"{warning} Its compendium packs were not checked or imported, a change to them needs a higher plugin version.";
    }

    private static PluginVersion? HigherVersion(RulePlugin? installed, PluginManifest manifest) =>
        installed?.Manifest.Version is { } version && version > manifest.Version ? version : null;

    private IReadOnlyList<string> Warnings(
        PluginManifest manifest, IReadOnlyList<RulePlugin> installed, int goldenCaseCount, int skippedPacks)
    {
        var warnings = new List<string>();
        if (goldenCaseCount == 0)
        {
            warnings.Add(NoGoldenCases);
        }

        if (skippedPacks > 0)
        {
            warnings.Add(updates.Accepts(manifest.Version) && updates.HigherThan(manifest.Version, installed) is { } higher
                ? $"{higher} is installed and higher than {manifest.Version}, so this server did not import the {skippedPacks} compendium pack(s)."
                : $"{manifest.Version} is a prerelease, so this server did not import its {skippedPacks} compendium pack(s).");
        }

        if (!updates.Accepts(manifest.Version))
        {
            warnings.Add($"{manifest.Version} is a prerelease, and this server chooses only releases for campaigns.");
        }
        else if (HigherVersion(updates.Resolve(installed, manifest.Version.MajorLine), manifest) is { } chosen)
        {
            warnings.Add(
                $"Campaigns keep {chosen}, which is higher than {manifest.Version}. Raise the version in the manifest.");
        }

        return warnings;
    }

    private async Task<GoldenCaseReport> RunGoldenCasesAsync(
        RulePluginInstallation plugin,
        InstallRulePluginCommand install,
        string? golden,
        IReadOnlyList<ContentPackImport> packs,
        CancellationToken cancellationToken)
    {
        if (plugin.Manifest is not { } manifest || !plugin.CanRun)
        {
            return new GoldenCaseReport(0, GoldenCaseRunner.SchemaProblems(golden));
        }

        return await goldenCases.RunAsync(
            new RulePluginScript(manifest.SystemId.Value, manifest.Version.Value, manifest.Api.Value, install.Script)
            {
                Name = manifest.Name,
            },
            new PackageEntrySource(packs.SelectMany(import => import.Parsed.Entries), PluginPackEntrySource.Parse(install.Pack)),
            golden,
            cancellationToken);
    }

    private static ImportStatus StatusOf(RulePluginInstallation plugin, IReadOnlyList<ContentPackImport> imports)
    {
        if (plugin.Installed is null)
        {
            return ImportStatus.Imported;
        }

        return !plugin.ReplacesContent && imports.All(import => import.Response.Status == ImportStatus.Unchanged)
            ? ImportStatus.Unchanged
            : ImportStatus.Updated;
    }

    private static void EnsureAccepted(PackFindings findings)
    {
        if (findings.Problems.Count > 0)
        {
            throw new PackageRejectedException(findings.Problems);
        }
    }

    private static void EnsureNoConflicts(IEnumerable<string?> conflicts)
    {
        string[] found = [.. conflicts.OfType<string>()];
        if (found.Length > 0)
        {
            throw new PackageConflictException(found);
        }
    }

    private static PackageRejectedException Rejected(string problem) => new([problem]);
}
