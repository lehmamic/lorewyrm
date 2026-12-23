using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Exceptions;
using DmTool.Application.RuleSystems;
using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Application.Compendium;

public sealed class ContentPackRetirements(
    ICompendiumRepository compendium,
    IBookContentRepository books,
    IContentPackRepository packs,
    RuleSystemDirectory ruleSystems,
    ContentPackWriteLock writeLock,
    IClock clock)
{
    internal async Task<ContentPackRetirementResponse?> PreviewAsync(string id, CancellationToken cancellationToken)
    {
        if (await FindAsync(id, cancellationToken) is not { Origin: not PackOrigin.Plugin } pack)
        {
            return null;
        }

        var entries = await compendium.ListByPackAsync(pack.Id, cancellationToken);
        var sections = await books.ListDependingOnAsync(pack.Id, cancellationToken);

        return new ContentPackRetirementResponse(
            entries.Count(entry => entry.LayerOf(pack.Id) is { RemovedAt: null } && entry.DependsOn(pack.Id)),
            sections.Select(section => (section.BookId, section.Chapter)).Distinct().Count());
    }

    internal async Task<ContentPackResponse> RetireAsync(string id, string locale, CancellationToken cancellationToken)
    {
        using var held = await writeLock.AcquireAsync(cancellationToken);
        var pack = await LoadAsync(id, cancellationToken);
        pack.EnsureCanBeRetired();

        await MarkAsync(pack.Id, clock.GetCurrentInstant(), cancellationToken);

        return await SaveAsync(pack.Retire(clock.GetCurrentInstant()), locale, cancellationToken);
    }

    internal async Task<ContentPackResponse> RestoreAsync(string id, string locale, CancellationToken cancellationToken)
    {
        using var held = await writeLock.AcquireAsync(cancellationToken);
        var pack = await LoadAsync(id, cancellationToken);

        await MarkAsync(pack.Id, retiredAt: null, cancellationToken);

        return await SaveAsync(pack.Restore(clock.GetCurrentInstant()), locale, cancellationToken);
    }

    private async Task MarkAsync(ContentPackId packId, Instant? retiredAt, CancellationToken cancellationToken)
    {
        var changed = (await compendium.ListByPackAsync(packId, cancellationToken))
            .Where(entry => entry.LayerOf(packId)!.RetiredAt is null == retiredAt is not null)
            .Select(entry => entry.WithRetired(packId, retiredAt))
            .ToArray();
        await compendium.SaveAsync(changed, cancellationToken);
        await books.SetRetiredAsync(packId, retiredAt, cancellationToken);
    }

    private async Task<ContentPackResponse> SaveAsync(ContentPack pack, string locale, CancellationToken cancellationToken)
    {
        await packs.SaveAsync(pack, cancellationToken);
        return ContentPackResponse.From(pack, await ruleSystems.LoadAsync(cancellationToken), locale);
    }

    private async Task<ContentPack> LoadAsync(string id, CancellationToken cancellationToken) =>
        await FindAsync(id, cancellationToken)
        ?? throw new ReferenceNotFoundException($"The content pack '{id}' is not installed.");

    private async Task<ContentPack?> FindAsync(string id, CancellationToken cancellationToken) =>
        ContentPackId.TryFrom(id, out var packId) ? await packs.FindByIdAsync(packId, cancellationToken) : null;
}
