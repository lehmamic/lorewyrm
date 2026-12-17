namespace DmTool.Domain.Compendium.Prerequisites;

public sealed record CharacterFacts(IReadOnlyDictionary<string, int> Values, IReadOnlySet<string> Entries)
{
    public int? Value(string key) => Values.TryGetValue(key, out var value) ? value : null;

    public bool Has(CompendiumEntryId entry) => Entries.Contains(entry.Value);
}
