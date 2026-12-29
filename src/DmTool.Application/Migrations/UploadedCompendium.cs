using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Migrations;

internal sealed class UploadedCompendium(ICompendiumEntryReader stored, IReadOnlyList<ContentPackImport> imports)
    : ICompendiumEntryReader
{
    private readonly Dictionary<CompendiumEntryId, CompendiumEntry> _returned = [];

    public IReadOnlyCollection<CompendiumEntry> Returned => _returned.Values;

    public async Task<IReadOnlyList<CompendiumEntry>> FindByIdsAsync(
        IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken)
    {
        var found = await ReadAsync(ids, cancellationToken);
        foreach (var entry in found)
        {
            _returned[entry.Id] = entry;
        }

        return found;
    }

    public async Task<CompendiumReplacements> ListReplacementsAsync(
        RuleSystemId systemId, IReadOnlyCollection<CompendiumEntryId> alsoReplaced, CancellationToken cancellationToken)
    {
        var changed = imports.SelectMany(import => import.Written.Keys.Concat(import.Removed.Keys))
            .Where(id => id.SystemId == systemId)
            .ToHashSet();
        var replaced = imports.SelectMany(import => import.Written.Values).SelectMany(layer => layer.Replaces);
        var (claims, active) = await stored.ListReplacementsAsync(
            systemId, [.. alsoReplaced.Union(replaced)], cancellationToken);
        if (changed.Count == 0)
        {
            return new CompendiumReplacements(claims, active);
        }

        var entries = await ReadAsync(changed, cancellationToken);
        return new CompendiumReplacements(
            [
                .. claims.Where(claim => claim.IsChosen || !changed.Contains(claim.By)),
                .. entries.SelectMany(entry => entry.ReplacementClaims),
            ],
            active.Except(changed)
                .Concat(entries.Where(entry => !entry.IsRemoved).Select(entry => entry.Id))
                .ToHashSet());
    }

    private async Task<CompendiumEntry[]> ReadAsync(
        IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken)
    {
        var entries = (await stored.FindByIdsAsync(ids, cancellationToken)).ToDictionary(entry => entry.Id);
        return
        [
            .. ids.Distinct()
                .Select(id => imports.Aggregate(
                    entries.GetValueOrDefault(id), (entry, import) => import.LayerOnto(id, entry)))
                .OfType<CompendiumEntry>(),
        ];
    }
}
