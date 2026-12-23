using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Tests;

internal sealed class InMemoryBookContentRepository(IContentPackRepository packs) : IBookContentRepository
{
    private readonly Dictionary<(BookSectionId Id, ContentPackId PackId), BookSection> _sections = [];

    public int SavedCount { get; private set; }

    public IReadOnlyCollection<BookSection> All => _sections.Values;

    public async Task<IReadOnlyList<BookSectionOutline>> ListOutlineAsync(
        RuleSystemId systemId, SourceAccess access, CancellationToken cancellationToken) =>
        [.. (await OpenAsync(systemId, access, cancellationToken)).Select(Outline)];

    public async Task<BookSection?> FindAsync(BookSectionId id, SourceAccess access, CancellationToken cancellationToken) =>
        (await OpenAsync(id.BookId.SystemId, access, cancellationToken)).FirstOrDefault(section => section.Id == id);

    public async Task<BookContentPage> SearchAsync(BookContentSearch search, CancellationToken cancellationToken)
    {
        var matches = (await OpenAsync(search.SystemId, search.Access, cancellationToken))
            .Where(section => search.BookId is null || section.Id.BookId == search.BookId)
            .Where(section => BookPlainText.Of(section.Text.Resolve(search.Locale, section.OriginalLanguage).Text)
                .Contains(search.Text, StringComparison.OrdinalIgnoreCase))
            .ToArray();
        return new BookContentPage([.. matches.Skip(search.Skip).Take(search.Take)], matches.Length);
    }

    public Task<IReadOnlyList<BookSectionOutline>> ListByImageAsync(ImageId imageId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<BookSectionOutline>>(
            [.. _sections.Values.Where(section => section.Images.Any(image => image.ImageId == imageId)).Select(Outline)]);

    public Task<IReadOnlyList<BookSectionVersion>> ListVersionsAsync(
        ContentPackId packId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<BookSectionVersion>>(
            [
                .. _sections.Values.Where(section => section.PackId == packId)
                    .Select(section => new BookSectionVersion(section.Id, section.ContentHash)),
            ]);

    public Task SaveAsync(IReadOnlyCollection<BookSection> sections, CancellationToken cancellationToken)
    {
        foreach (var section in sections)
        {
            _sections[(section.Id, section.PackId)] = section;
            SavedCount++;
        }

        return Task.CompletedTask;
    }

    public Task DeleteAsync(
        ContentPackId packId, IReadOnlyCollection<BookSectionId> ids, CancellationToken cancellationToken)
    {
        foreach (var id in ids)
        {
            _sections.Remove((id, packId));
        }

        return Task.CompletedTask;
    }

    private async Task<IReadOnlyList<BookSection>> OpenAsync(
        RuleSystemId systemId, SourceAccess access, CancellationToken cancellationToken)
    {
        var installed = (await packs.ListAsync(cancellationToken)).ToDictionary(pack => pack.Id);
        var shown = PackBook.Shown(
            _sections.Values.Select(section => PackBook.Of(
                section.Id.BookId, section.PackId, section.Kind, installed.GetValueOrDefault(section.PackId))),
            access);
        return
        [
            .. _sections.Values
                .Where(section => section.Id.BookId.SystemId == systemId
                    && section.IsOpen(access)
                    && shown[section.Id.BookId] == section.PackId)
                .OrderBy(section => section.Id.BookId.Value, StringComparer.Ordinal)
                .ThenBy(section => section.Position),
        ];
    }

    private static BookSectionOutline Outline(BookSection section) =>
        new(
            section.Id,
            section.PackId,
            section.Kind,
            section.Position,
            section.ChapterTitle,
            section.Title,
            section.Page,
            section.OriginalLanguage);
}
