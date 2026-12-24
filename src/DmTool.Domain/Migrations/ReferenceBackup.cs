using System.Security.Cryptography;
using System.Text;
using DmTool.Domain.Compendium;

namespace DmTool.Domain.Migrations;

public sealed record ReferenceBackup(IReadOnlyList<ReferenceValue> Values)
{
    public static ReferenceBackup Rewrite(IReferencesEntries target, EntryReferenceMap replace)
    {
        var before = Read(target);
        target.MapEntryReferences((path, form, value, maxLength) =>
        {
            var replaced = replace(path, form, value, maxLength);
            return replaced == value || replaced.Length <= maxLength
                ? replaced
                : throw new DomainException($"The rewritten field '{path}' is longer than {maxLength} characters.");
        });

        return new ReferenceBackup(
        [
            .. Read(target)
                .Where(after => before[after.Key] != after.Value)
                .Select(after => new ReferenceValue(after.Key, before[after.Key], FingerprintOf(after.Value))),
        ]);
    }

    public bool Restore(IReferencesEntries target)
    {
        var backup = Values.ToDictionary(value => value.Path, StringComparer.Ordinal);
        target.MapEntryReferences((path, _, value, _) =>
            backup.TryGetValue(path, out var former) && former.Fingerprint == FingerprintOf(value) ? former.Value : value);
        var restored = Read(target);

        return Values.All(former => restored.GetValueOrDefault(former.Path) == former.Value);
    }

    public bool IsWrittenTo(IReferencesEntries target)
    {
        var current = Read(target);

        return Values.Any(value => current.TryGetValue(value.Path, out var text) && FingerprintOf(text) == value.Fingerprint);
    }

    public ReferenceBackup MergedOver(ReferenceBackup former) =>
        new([.. Values, .. former.Values.Where(old => Values.All(value => value.Path != old.Path))]);

    private static Dictionary<string, string> Read(IReferencesEntries target)
    {
        var values = new Dictionary<string, string>(StringComparer.Ordinal);
        target.MapEntryReferences((path, _, value, _) =>
        {
            values.Add(path, value);
            return value;
        });
        return values;
    }

    private static string FingerprintOf(string value) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
}
