using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;
using NodaTime;

namespace DmTool.Application.Tests;

internal sealed class InMemoryBookContentRepository(IContentPackRepository packs) : IBookContentRepository
{
    private readonly Dictionary<(BookSectionId Id, ContentPackId PackId), BookSection> _sections = [];

    private readonly Dictionary<(BookSectionId Id, ContentPackId PackId), Instant> _retired = [];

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
            [.. Live.Where(section => section.Images.Any(image => image.ImageId == imageId)).Select(Outline)]);

    public Task<IReadOnlySet<BookId>> ListWithTextAsync(CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlySet<BookId>>(Live.Select(section => section.Id.BookId).ToHashSet());

    public Task<IReadOnlyList<BookSectionVersion>> ListVersionsAsync(
        ContentPackId packId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<BookSectionVersion>>(
            [
                .. _sections.Values.Where(section => section.PackId == packId)
                    .Select(section => new BookSectionVersion(
                        section.Id, section.ContentHash, _retired.ContainsKey((section.Id, section.PackId)))),
            ]);

    public Task<IReadOnlyList<BookSectionId>> ListDependingOnAsync(
        ContentPackId packId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<BookSectionId>>(
            [
                .. _sections.Values.Where(section => section.PackId == packId)
                    .Select(section => section.Id)
                    .Where(id => Live.All(other => other.Id != id || other.PackId == packId)),
            ]);

    public Task SetRetiredAsync(ContentPackId packId, Instant? retiredAt, CancellationToken cancellationToken)
    {
        foreach (var key in _sections.Keys.Where(key => key.PackId == packId))
        {
            if (retiredAt is null)
            {
                _retired.Remove(key);
            }
            else
            {
                _retired[key] = retiredAt.Value;
            }
        }

        return Task.CompletedTask;
    }

    public Task SaveAsync(IReadOnlyCollection<BookSection> sections, CancellationToken cancellationToken)
    {
        foreach (var section in sections)
        {
            _sections[(section.Id, section.PackId)] = section;
            _retired.Remove((section.Id, section.PackId));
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
            _retired.Remove((id, packId));
        }

        return Task.CompletedTask;
    }

    public IAsyncEnumerable<BookSection> ReadLiveAsync(RuleSystemId systemId, CancellationToken cancellationToken) =>
        Live.Where(section => section.Id.BookId.SystemId == systemId).ToArray().ToAsyncEnumerable();

    public Task<IReadOnlyList<RetiredBookSection>> ListRetiredAsync(
        ContentPackId packId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<RetiredBookSection>>(
            [.. _retired.Where(key => key.Key.PackId == packId).Select(key => new RetiredBookSection(_sections[key.Key], key.Value))]);

    public Task RestoreMissingAsync(
        IReadOnlyCollection<RetiredBookSection> sections, CancellationToken cancellationToken)
    {
        foreach (var (section, retiredAt) in sections)
        {
            if (_sections.TryAdd((section.Id, section.PackId), section))
            {
                _retired[(section.Id, section.PackId)] = retiredAt;
            }
        }

        return Task.CompletedTask;
    }

    private IEnumerable<BookSection> Live =>
        _sections.Where(section => !_retired.ContainsKey(section.Key)).Select(section => section.Value);

    private async Task<IReadOnlyList<BookSection>> OpenAsync(
        RuleSystemId systemId, SourceAccess access, CancellationToken cancellationToken)
    {
        var installed = (await packs.ListAsync(cancellationToken)).ToDictionary(pack => pack.Id);
        var shown = PackBook.Shown(
            Live.Select(section => PackBook.Of(
                section.Id.BookId, section.PackId, section.Kind, installed.GetValueOrDefault(section.PackId))),
            access);
        return
        [
            .. Live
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
