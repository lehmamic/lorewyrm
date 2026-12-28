using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;

namespace DmTool.Application.Tests;

internal sealed class InMemoryReferencingDocuments<TAggregate>(
    MigrationSubjectKind kind,
    Func<IEnumerable<TAggregate>> all,
    Func<TAggregate, Guid> idOf,
    Func<TAggregate, CancellationToken, Task> update)
    : IReferencingDocuments
    where TAggregate : class, IReferencesEntries
{
    public MigrationSubjectKind Kind => kind;

    public Task<IReadOnlyList<Guid>> ListIdsAsync(CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<Guid>>([.. all().Select(idOf)]);

    public IAsyncEnumerable<ReferencingDocument> ReadAllAsync(CancellationToken cancellationToken) =>
        all().Select(document => new ReferencingDocument(idOf(document), document)).ToAsyncEnumerable();

    public Task<IReferencesEntries?> FindAsync(Guid id, CancellationToken cancellationToken) =>
        Task.FromResult<IReferencesEntries?>(all().FirstOrDefault(document => idOf(document) == id));

    public Task UpdateAsync(IReferencesEntries document, CancellationToken cancellationToken) =>
        update((TAggregate)document, cancellationToken);
}
