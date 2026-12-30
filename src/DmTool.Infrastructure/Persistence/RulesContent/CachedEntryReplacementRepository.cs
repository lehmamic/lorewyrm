using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Infrastructure.Persistence.Compendium;

namespace DmTool.Infrastructure.Persistence.RulesContent;

internal sealed class CachedEntryReplacementRepository(MongoEntryReplacementRepository stored, RulesContentCache cache)
    : IEntryReplacementRepository
{
    public Task ChooseAsync(EntryReplacement choice, CancellationToken cancellationToken) =>
        cache.ChangeAsync(() => stored.ChooseAsync(choice, cancellationToken));

    public Task ForgetChoicesAsync(IReadOnlyCollection<EntryReplacement> choices, CancellationToken cancellationToken) =>
        choices.Count == 0
            ? Task.CompletedTask
            : cache.ChangeAsync(() => stored.ForgetChoicesAsync(choices, cancellationToken));

    public Task KeepClaimsAsync(IReadOnlyCollection<ReplacementClaim> claims, CancellationToken cancellationToken) =>
        claims.Count == 0
            ? Task.CompletedTask
            : cache.ChangeAsync(() => stored.KeepClaimsAsync(claims, cancellationToken));
}
