using System.Runtime.CompilerServices;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;

namespace DmTool.Application.Compendium;

public sealed class EntryReferenceScanner(IEnumerable<IReferencingDocuments> documents, IMigrationRunRepository runs)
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
                foreach (var hit in Find(document.MapEntryReferences, new MigrationSubject(source.Kind, id), document, wanted))
                {
                    yield return hit;
                }
            }
        }

        await foreach (var backup in runs.ReadStateBackupsAsync(cancellationToken))
        {
            var hits = Find(
                map =>
                {
                    backup.Character?.WithEntryReferences(map);
                    backup.Statblock?.WithEntryReferences(map);
                },
                backup.Subject,
                document: null,
                wanted);
            if (hits.Count > 0
                && await documents.Single(source => source.Kind == backup.Subject.Kind).FindAsync(backup.Subject.Id, cancellationToken)
                    is { } document)
            {
                foreach (var hit in hits)
                {
                    yield return hit with { Document = document, IsBackup = true };
                }
            }
        }
    }

    private static HashSet<EntryReferenceHit> Find(
        Action<EntryReferenceMap> read, MigrationSubject subject, IReferencesEntries? document, IReadOnlySet<string> wanted)
    {
        var hits = new HashSet<EntryReferenceHit>();
        read((path, form, value, _) =>
        {
            foreach (var found in EntryReferenceReading.Find(form, value, wanted))
            {
                var place = CompendiumReferencePlaces.Of(subject.Kind, path, form, found.IsLink);
                hits.Add(new EntryReferenceHit(found.EntryId, place, subject.Kind, subject.Id, document!));
            }

            return value;
        });
        return hits;
    }
}
