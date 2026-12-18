namespace DmTool.Domain;

public static class Aliases
{
    public const int MaxCount = 20;

    internal static IReadOnlyList<string> Normalize(IEnumerable<string?> aliases, int maxLength, string what)
    {
        string[] normalized =
        [
            .. aliases
                .Select(alias => Text.Optional(alias, maxLength, what))
                .OfType<string>()
                .Distinct(StringComparer.Ordinal),
        ];

        return normalized.Length > MaxCount
            ? throw new DomainException($"There must not be more than {MaxCount} aliases.")
            : normalized;
    }
}
