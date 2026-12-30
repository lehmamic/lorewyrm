using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using NodaTime;

namespace DmTool.Application.Packages;

public sealed class PluginCompendium(ContentPackImporter importer, IContentPackRepository contentPacks, IClock clock)
{
    internal async Task<PluginCompendiumImport> PrepareAsync(
        IReadOnlyList<ContentPackBundle> packs, RuleSystemId? systemId, CancellationToken cancellationToken)
    {
        var imports = new List<ContentPackImport>();
        var problems = new List<string>();
        var owners = new Dictionary<string, string>(StringComparer.Ordinal);

        foreach (var pack in packs)
        {
            var folder = $"compendium/{pack.Name}";
            ContentPackImport import;
            try
            {
                import = await importer.PrepareAsync(
                    new ImportContentPackCommand(pack.Pack, pack.Images), new PluginPackRules(pack.Name, systemId), cancellationToken);
            }
            catch (ContentPackRejectedException exception)
            {
                problems.AddRange(exception.Problems.Select(problem => $"{folder}: {problem}"));
                continue;
            }

            imports.Add(import);
            var ids = import.Parsed.Entries.Select(entry => entry.Id.Value)
                .Concat(import.Parsed.Sections.Select(section => section.Id.Value));
            problems.AddRange(ids
                .Where(id => !owners.TryAdd(id, folder))
                .Select(id => $"{folder}: {id}: the id is also used in {owners[id]}"));
        }

        return new PluginCompendiumImport(imports, problems);
    }

    internal async Task<PackFindings> CheckAcrossPacksAsync(
        PluginManifest manifest,
        string pluginPack,
        IReadOnlyList<ContentPackImport> prepared,
        bool bringsCompendium,
        CancellationToken cancellationToken)
    {
        var fromPlugin = PackEntry.Of(PluginPackEntrySource.Parse(pluginPack), manifest);
        ContentPackImport[] packs = [.. prepared.Where(import => !import.IsOfRetiredPack)];
        PackEntry[] incoming = [.. fromPlugin, .. packs.SelectMany(import => import.PackEntries)];

        return bringsCompendium
            ? await importer.CheckAcrossPacksAsync(
                manifest.SystemId,
                incoming,
                packs.Select(import => import.Parsed.Pack.Id).ToHashSet(),
                includeInstalledPlugin: false,
                cancellationToken)
            : ReplacementRules.Check(incoming, installed: []);
    }

    internal async Task ApplyAsync(IEnumerable<ContentPackImport> imports, CancellationToken cancellationToken)
    {
        foreach (var import in imports)
        {
            await importer.ApplyAsync(import, cancellationToken);
        }
    }

    internal async Task UpdateOwnershipAsync(
        RuleSystemId systemId, IReadOnlyCollection<ContentPackImport> brought, CancellationToken cancellationToken)
    {
        var ids = brought.Select(import => import.Parsed.Pack.Id).ToHashSet();
        var changed = (await contentPacks.ListAsync(cancellationToken))
            .Where(pack => pack.SystemId == systemId && pack.Origin == PackOrigin.Plugin)
            .Where(pack => pack.ComesWithPlugin != ids.Contains(pack.Id));

        foreach (var pack in changed.ToArray())
        {
            await contentPacks.SaveAsync(
                ids.Contains(pack.Id) ? pack.ReturnToPlugin() : pack.ReleaseFromPlugin(clock.GetCurrentInstant()),
                cancellationToken);
        }
    }
}
