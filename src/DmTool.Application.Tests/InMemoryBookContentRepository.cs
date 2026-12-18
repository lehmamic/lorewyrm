using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Tests;

internal sealed class InMemoryBookContentRepository : IBookContentRepository
{
    private readonly Dictionary<BookSectionId, BookSection> _sections = [];

    public int SavedCount { get; private set; }

    public IReadOnlyCollection<BookSection> All => _sections.Values;

    public Task<IReadOnlyList<BookSectionOutline>> ListOutlineAsync(
        RuleSystemId systemId, SourceAccess access, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<BookSectionOutline>>([.. Open(systemId, access).Select(Outline)]);

    public Task<BookSection?> FindAsync(BookSectionId id, CancellationToken cancellationToken) =>
        Task.FromResult(_sections.GetValueOrDefault(id));

    public Task<BookContentPage> SearchAsync(BookContentSearch search, CancellationToken cancellationToken)
    {
        var matches = Open(search.SystemId, search.Access)
            .Where(section => search.BookId is null || section.Id.BookId == search.BookId)
            .Where(section => BookPlainText.Of(section.Text.Resolve(search.Locale, section.OriginalLanguage).Text)
                .Contains(search.Text, StringComparison.OrdinalIgnoreCase))
            .ToArray();
        return Task.FromResult(new BookContentPage([.. matches.Skip(search.Skip).Take(search.Take)], matches.Length));
    }

    public Task<IReadOnlyList<BookSectionOutline>> ListByImageAsync(ImageId imageId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<BookSectionOutline>>(
            [.. _sections.Values.Where(section => section.Images.Any(image => image.ImageId == imageId)).Select(Outline)]);

    public Task<IReadOnlyList<BookSectionVersion>> ListVersionsAsync(
        ContentPackId packId, IReadOnlyCollection<BookSectionId> ids, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<BookSectionVersion>>(
            [
                .. _sections.Values.Where(section => section.PackId == packId || ids.Contains(section.Id))
                    .Select(section => new BookSectionVersion(section.Id, section.PackId, section.ContentHash)),
            ]);

    public Task SaveAsync(IReadOnlyCollection<BookSection> sections, CancellationToken cancellationToken)
    {
        foreach (var section in sections)
        {
            _sections[section.Id] = section;
            SavedCount++;
        }

        return Task.CompletedTask;
    }

    public Task DeleteAsync(IReadOnlyCollection<BookSectionId> ids, CancellationToken cancellationToken)
    {
        foreach (var id in ids)
        {
            _sections.Remove(id);
        }

        return Task.CompletedTask;
    }

    private IEnumerable<BookSection> Open(RuleSystemId systemId, SourceAccess access) =>
        _sections.Values
            .Where(section => section.Id.BookId.SystemId == systemId && section.IsOpen(access))
            .OrderBy(section => section.Id.BookId.Value, StringComparer.Ordinal)
            .ThenBy(section => section.Position);

    private static BookSectionOutline Outline(BookSection section) =>
        new(section.Id, section.Kind, section.Position, section.ChapterTitle, section.Title, section.Page, section.OriginalLanguage);
}
