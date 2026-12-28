using DmTool.Domain.Compendium;

namespace DmTool.Application.Abstractions.Persistence;

public interface IEntryReplacementRepository
{
    Task ChooseAsync(EntryReplacement choice, CancellationToken cancellationToken);

    Task ForgetChoicesAsync(IReadOnlyCollection<EntryReplacement> choices, CancellationToken cancellationToken);

    Task KeepClaimsAsync(IReadOnlyCollection<ReplacementClaim> claims, CancellationToken cancellationToken);
}
