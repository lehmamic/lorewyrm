using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;

namespace DmTool.Application.Abstractions.Persistence;

public interface IReferencingDocuments
{
    MigrationSubjectKind Kind { get; }

    Task<IReadOnlyList<Guid>> ListIdsAsync(CancellationToken cancellationToken);

    IAsyncEnumerable<ReferencingDocument> ReadAllAsync(CancellationToken cancellationToken);

    Task<IReferencesEntries?> FindAsync(Guid id, CancellationToken cancellationToken);

    Task UpdateAsync(IReferencesEntries document, CancellationToken cancellationToken);
}
