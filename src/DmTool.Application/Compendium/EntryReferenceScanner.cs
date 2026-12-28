using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

public sealed class EntryReferenceScanner(IEnumerable<IReferencingDocuments> documents)
{
    internal async Task<IReadOnlyCollection<EntryReferenceHit>> ScanAsync(
        IReadOnlySet<string> wanted, CancellationToken cancellationToken)
    {
        var hits = new HashSet<EntryReferenceHit>();
        if (wanted.Count == 0)
        {
            return hits;
        }

        foreach (var source in documents)
        {
            await foreach (var (id, document) in source.ReadAllAsync(cancellationToken))
            {
                document.MapEntryReferences((path, form, value, _) =>
                {
                    foreach (var found in EntryReferenceReading.Find(form, value, wanted))
                    {
                        var place = CompendiumReferencePlaces.Of(source.Kind, path, form, found.IsLink);
                        hits.Add(new EntryReferenceHit(found.EntryId, place, source.Kind, id, document));
                    }

                    return value;
                });
            }
        }

        return hits;
    }
}
