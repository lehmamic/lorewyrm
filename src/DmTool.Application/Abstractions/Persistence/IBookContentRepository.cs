using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Abstractions.Persistence;

public interface IBookContentRepository
{
    Task<IReadOnlyList<BookSectionOutline>> ListOutlineAsync(
        RuleSystemId systemId, SourceAccess access, CancellationToken cancellationToken);

    Task<BookSection?> FindAsync(BookSectionId id, CancellationToken cancellationToken);

    Task<BookContentPage> SearchAsync(BookContentSearch search, CancellationToken cancellationToken);

    Task<IReadOnlyList<BookSectionOutline>> ListByImageAsync(ImageId imageId, CancellationToken cancellationToken);

    Task<IReadOnlyList<BookSectionVersion>> ListVersionsAsync(
        ContentPackId packId, IReadOnlyCollection<BookSectionId> ids, CancellationToken cancellationToken);

    Task SaveAsync(IReadOnlyCollection<BookSection> sections, CancellationToken cancellationToken);

    Task DeleteAsync(IReadOnlyCollection<BookSectionId> ids, CancellationToken cancellationToken);
}
