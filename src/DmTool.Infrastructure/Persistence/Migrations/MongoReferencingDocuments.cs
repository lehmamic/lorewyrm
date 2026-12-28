using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;

namespace DmTool.Infrastructure.Persistence.Migrations;

internal sealed class MongoReferencingDocuments<TAggregate>(
    MigrationSubjectKind kind,
    Func<CancellationToken, Task<IReadOnlyList<Guid>>> listIds,
    Func<CancellationToken, IAsyncEnumerable<ReferencingDocument>> readAll,
    Func<Guid, CancellationToken, Task<TAggregate?>> find,
    Func<TAggregate, CancellationToken, Task> update)
    : IReferencingDocuments
    where TAggregate : class, IReferencesEntries
{
    public MigrationSubjectKind Kind => kind;

    public Task<IReadOnlyList<Guid>> ListIdsAsync(CancellationToken cancellationToken) => listIds(cancellationToken);

    public IAsyncEnumerable<ReferencingDocument> ReadAllAsync(CancellationToken cancellationToken) =>
        readAll(cancellationToken);

    public async Task<IReferencesEntries?> FindAsync(Guid id, CancellationToken cancellationToken) =>
        await find(id, cancellationToken);

    public Task UpdateAsync(IReferencesEntries document, CancellationToken cancellationToken) =>
        update((TAggregate)document, cancellationToken);
}
