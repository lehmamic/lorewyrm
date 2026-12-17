using DmTool.Domain;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

internal static class CompendiumEntryIds
{
    public static IReadOnlyList<CompendiumEntryId> Parse(IReadOnlyList<string> ids, int max)
    {
        if (ids.Count > max)
        {
            throw new DomainException($"Ask for at most {max} compendium entries at once.");
        }

        var invalid = ids.Where(id => !CompendiumEntryId.IsValid(id)).ToArray();
        if (invalid.Length > 0)
        {
            throw new DomainException(
                $"These are no compendium entry ids (<system>:<type>:<slug>): {string.Join(", ", invalid)}.");
        }

        return [.. ids.Distinct(StringComparer.Ordinal).Select(CompendiumEntryId.From)];
    }
}
