using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;
using NodaTime;

namespace DmTool.Application.Abstractions.Persistence;

public interface IBookContentRepository : IRetiredBookSectionStore
{
    Task<IReadOnlyList<BookSectionOutline>> ListOutlineAsync(
        RuleSystemId systemId, SourceAccess access, CancellationToken cancellationToken);

    Task<BookSection?> FindAsync(BookSectionId id, SourceAccess access, CancellationToken cancellationToken);

    IAsyncEnumerable<BookSection> ReadLiveAsync(RuleSystemId systemId, CancellationToken cancellationToken);

    Task<BookContentPage> SearchAsync(BookContentSearch search, CancellationToken cancellationToken);

    Task<IReadOnlyList<BookSectionOutline>> ListByImageAsync(ImageId imageId, CancellationToken cancellationToken);

    Task<IReadOnlySet<BookId>> ListWithTextAsync(CancellationToken cancellationToken);

    Task<IReadOnlyList<BookSectionVersion>> ListVersionsAsync(ContentPackId packId, CancellationToken cancellationToken);

    Task<IReadOnlyList<BookSectionId>> ListDependingOnAsync(ContentPackId packId, CancellationToken cancellationToken);

    Task SetRetiredAsync(ContentPackId packId, Instant? retiredAt, CancellationToken cancellationToken);

    Task SaveAsync(IReadOnlyCollection<BookSection> sections, CancellationToken cancellationToken);
}
