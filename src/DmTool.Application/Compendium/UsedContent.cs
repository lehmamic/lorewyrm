using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

internal sealed class UsedContent(
    RemovedContent removed,
    IReadOnlyDictionary<string, CompendiumEntry> entries,
    ILookup<string, EntryReferenceHit> objects,
    ILookup<string, ReferencingContentResponse> contents,
    IReadOnlyDictionary<string, ReferencedEntryResponse> choices,
    IReadOnlySet<string> packsWithActiveEntries)
{
    public RemovedContent Removed => removed;

    public RemovedSubject? Find(string? entryId, string? packId)
    {
        var subjects = (entryId, packId) switch
        {
            (not null, null) => removed.Entries,
            (not null, not null) => removed.Layers,
            _ => removed.Packs,
        };
        return subjects.FirstOrDefault(subject => subject.EntryId == entryId && subject.PackId == packId);
    }

    // The links of a retired pack name the layer, also when no other pack brings the entry.
    public RemovedSubject? FindOrEntry(string? entryId, string? packId) =>
        Find(entryId, packId)
        ?? (packId is null ? null : removed.Entries.FirstOrDefault(entry => entry.EntryId == entryId && entry.PackIds.Contains(packId)));

    public CompendiumEntry? FindEntry(string id) => entries.GetValueOrDefault(id);

    public IReadOnlyList<EntryReferenceHit> ObjectsOf(RemovedSubject subject) =>
        [.. subject.EntryNames.Keys.SelectMany(id => objects[id])];

    public IReadOnlyList<ReferencingContentResponse> ContentOf(RemovedSubject subject) =>
    [
        .. subject.EntryNames.Keys.SelectMany(id => contents[id])
            .Distinct()
            .OrderBy(content => content.Kind)
            .ThenBy(content => content.Name, StringComparer.OrdinalIgnoreCase)
            .ThenBy(content => content.TargetId, StringComparer.Ordinal),
    ];

    public ReferencedEntryResponse? ChoiceFor(RemovedSubject subject) =>
        subject is { EntryId: { } id, PackId: null } ? choices.GetValueOrDefault(id) : null;

    // A pack is retired with active entries only when the server stopped while it was restored.
    public bool IsUsed(RemovedSubject subject) =>
        subject.EntryNames.Keys.Any(id => objects.Contains(id) || contents.Contains(id))
        || (subject is { EntryId: null, PackId: { } packId } && packsWithActiveEntries.Contains(packId));
}
