using DmTool.Domain.RuleSystems;

namespace DmTool.Domain.Compendium;

public sealed class SourceAccess(IReadOnlySet<BookId> openBooks)
{
    public static SourceAccess OnlyOpen { get; } = new(new HashSet<BookId>());

    public IReadOnlySet<BookId> OpenBooks { get; } = openBooks;

    public bool IsUnlocked(RuleSystemId system, string source, SourceKind kind) =>
        kind == SourceKind.Srd || OpenBooks.Any(book => book.SystemId == system && book.Source == source);

    public bool IsUnlocked(BookId book, SourceKind kind) => IsUnlocked(book.SystemId, book.Source, kind);

    public IReadOnlyList<string> OpenSourcesOf(RuleSystemId system) =>
        [.. OpenBooks.Where(book => book.SystemId == system).Select(book => book.Source)];
}
