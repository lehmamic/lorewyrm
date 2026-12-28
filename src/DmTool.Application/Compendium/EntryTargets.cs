using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

internal sealed class EntryTargets(IReadOnlyDictionary<string, EntryTarget> targets)
{
    public static async Task<EntryTargets> LoadAsync(
        CompendiumEntryLookup lookup,
        IEnumerable<string> values,
        SourceAccess access,
        string locale,
        CancellationToken cancellationToken)
    {
        CompendiumEntryId[] ids =
            [.. values.Where(CompendiumEntryId.IsValid).Distinct(StringComparer.Ordinal).Select(CompendiumEntryId.From)];
        var found = await lookup.FindAsync(ids, cancellationToken);

        return new EntryTargets(found
            .Where(target => !target.Value.IsRemoved && !target.Value.IsLocked(access))
            .ToDictionary(
                target => target.Key.Value,
                target => new EntryTarget(target.Value.Id.Value, target.Value.Read(access).NameIn(locale)),
                StringComparer.Ordinal));
    }

    public EntryTarget? Find(string value) => targets.GetValueOrDefault(value);
}
