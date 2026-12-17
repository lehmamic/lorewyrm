namespace DmTool.Domain.Compendium;

public sealed class SourceAccess(IReadOnlySet<string> unlockedBooks)
{
    public static SourceAccess OnlyOpen { get; } = new(new HashSet<string>(StringComparer.Ordinal));

    public bool IsUnlocked(string source, SourceKind kind) => kind == SourceKind.Srd || unlockedBooks.Contains(source);
}
