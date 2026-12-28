using System.Runtime.CompilerServices;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

public sealed class EntryReferenceScanner(IEnumerable<IReferencingDocuments> documents)
{
    internal async IAsyncEnumerable<EntryReferenceHit> ScanAsync(
        IReadOnlySet<string> wanted, [EnumeratorCancellation] CancellationToken cancellationToken)
    {
        if (wanted.Count == 0)
        {
            yield break;
        }

        foreach (var source in documents)
        {
            await foreach (var (id, document) in source.ReadAllAsync(cancellationToken))
            {
                var hits = new HashSet<EntryReferenceHit>();
                document.MapEntryReferences((path, form, value, _) =>
                {
                    foreach (var found in EntryReferenceReading.Find(form, value, wanted))
                    {
                        var place = CompendiumReferencePlaces.Of(source.Kind, path, form, found.IsLink);
                        hits.Add(new EntryReferenceHit(found.EntryId, place, source.Kind, id, document));
                    }

                    return value;
                });

                foreach (var hit in hits)
                {
                    yield return hit;
                }
            }
        }
    }
}
