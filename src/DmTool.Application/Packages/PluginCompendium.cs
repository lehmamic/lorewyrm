using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Packages;

public sealed class PluginCompendium(ContentPackImporter importer)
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

    internal async Task ApplyAsync(IEnumerable<ContentPackImport> imports, CancellationToken cancellationToken)
    {
        foreach (var import in imports)
        {
            await importer.ApplyAsync(import, cancellationToken);
        }
    }
}
