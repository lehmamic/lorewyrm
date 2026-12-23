using System.Text.Json;
using DmTool.Application.Abstractions.Packages;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.RulePlugins;
using DmTool.Application.RulePlugins.Commands.InstallRulePlugin;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using Mediator;

namespace DmTool.Application.Packages.Commands.UploadPackage;

public sealed class UploadPackageCommandHandler(
    IAuthorizationPolicy policy,
    IPackageArchiveReader archives,
    ContentPackImporter importer,
    RulePluginInstaller installer,
    GoldenCaseRunner goldenCases,
    IRulePluginRepository plugins,
    PluginUpdatePolicy updates,
    ContentPackWriteLock writeLock,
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
        var problems = new List<string>();
        var import = await PrepareAsync(
            new ImportContentPackCommand(content.Pack!, content.Images), rules: null, string.Empty, problems, cancellationToken);
        if (import is null)
        {
            throw new PackageRejectedException(problems);
        }

        EnsureNoConflicts([import.Conflict]);

        if (!dryRun)
        {
            await importer.ApplyAsync(import, cancellationToken);
        }

        var response = import.Response;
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

        var golden = await RunGoldenCasesAsync(plugin, install, content.GoldenCases, cancellationToken);
        problems.AddRange(golden.Problems);

        var prepared = await PrepareCompendiumAsync(content, plugin.Manifest?.SystemId, problems, cancellationToken);

        if (problems.Count > 0 || plugin.Manifest is not { } manifest)
        {
            throw new PackageRejectedException(problems);
        }

        var installed = manifest.Version.IsPrerelease
            ? await plugins.ListBySystemAsync(manifest.SystemId, cancellationToken)
            : [];
        var importsPacks = updates.Accepts(manifest.Version) && HigherVersion(updates.Latest(installed), manifest) is null;
        IReadOnlyList<ContentPackImport> imports = importsPacks ? prepared : [];
        EnsureNoConflicts([plugin.Conflict, .. imports.Select(import => import.Conflict)]);

        var warnings = Warnings(manifest, installed, golden.Cases, skippedPacks: prepared.Count - imports.Count);

        if (!dryRun)
        {
            foreach (var import in imports)
            {
                await importer.ApplyAsync(import, cancellationToken);
            }

            await sender.Send(install, cancellationToken);
        }

        return new UploadPackageResponse(
            PackageKind.Plugin,
            manifest.SystemId.Value,
            manifest.Version.Value,
            StatusOf(plugin, imports),
            [.. warnings, .. imports.SelectMany(import => import.Response.Warnings)],
            new UploadPackageDetails(golden.Cases, [.. imports.Select(import => import.Response)]));
    }

    private static string ReplacedWarning(RemovedRulePlugin removed, PackageContent content)
    {
        var warning = $"The rule plugin {removed.Id} was replaced by {removed.ReplacedBy}, so nothing was installed.";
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
            warnings.Add(updates.Accepts(manifest.Version) && HigherVersion(updates.Latest(installed), manifest) is { } higher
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
        RulePluginInstallation plugin, InstallRulePluginCommand install, string? golden, CancellationToken cancellationToken)
    {
        if (plugin.Manifest is not { } manifest || !plugin.CanRun)
        {
            return new GoldenCaseReport(0, GoldenCaseRunner.SchemaProblems(golden));
        }

        return await goldenCases.RunAsync(
            new RulePluginScript(manifest.SystemId.Value, manifest.Version.Value, manifest.Api.Value, install.Script),
            PluginPackEntrySource.Parse(install.Pack),
            golden,
            cancellationToken);
    }

    private async Task<IReadOnlyList<ContentPackImport>> PrepareCompendiumAsync(
        PackageContent content, RuleSystemId? systemId, List<string> problems, CancellationToken cancellationToken)
    {
        var imports = new List<ContentPackImport>();
        var owners = new Dictionary<string, string>(StringComparer.Ordinal);

        foreach (var bundle in content.Compendium)
        {
            var folder = $"compendium/{bundle.Name}";
            var import = await PrepareAsync(
                new ImportContentPackCommand(bundle.Pack, bundle.Images),
                new PluginPackRules(bundle.Name, systemId),
                $"{folder}: ",
                problems,
                cancellationToken);
            if (import is null)
            {
                continue;
            }

            imports.Add(import);
            var ids = import.Parsed.Entries.Select(entry => entry.Id.Value)
                .Concat(import.Parsed.Sections.Select(section => section.Id.Value));
            problems.AddRange(ids
                .Where(id => !owners.TryAdd(id, folder))
                .Select(id => $"{folder}: {id}: the id is also used in {owners[id]}"));
        }

        return imports;
    }

    private async Task<ContentPackImport?> PrepareAsync(
        ImportContentPackCommand command,
        PluginPackRules? rules,
        string prefix,
        List<string> problems,
        CancellationToken cancellationToken)
    {
        try
        {
            return await importer.PrepareAsync(command, rules, cancellationToken);
        }
        catch (ContentPackRejectedException exception)
        {
            problems.AddRange(exception.Problems.Select(problem => prefix + problem));
            return null;
        }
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
