using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Migrations;

internal sealed class UploadedCompendium(ICompendiumEntryReader stored, IReadOnlyList<ContentPackImport> imports)
    : ICompendiumEntryReader
{
    private readonly Dictionary<CompendiumEntryId, CompendiumEntry> _returned = [];

    public IReadOnlyCollection<CompendiumEntry> Returned => _returned.Values;

    public async Task<IReadOnlyList<CompendiumEntry>> FindByIdsAsync(
        IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken)
    {
        var entries = (await stored.FindByIdsAsync(ids, cancellationToken)).ToDictionary(entry => entry.Id);
        CompendiumEntry[] found =
        [
            .. ids.Distinct()
                .Select(id => imports.Aggregate(
                    entries.GetValueOrDefault(id), (entry, import) => import.LayerOnto(id, entry)))
                .OfType<CompendiumEntry>(),
        ];
        foreach (var entry in found)
        {
            _returned[entry.Id] = entry;
        }

        return found;
    }
}
