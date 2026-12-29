using System.Collections.ObjectModel;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Exceptions;
using DmTool.Application.Migrations;
using DmTool.Application.RulePlugins;
using DmTool.Application.RuleSystems;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using DmTool.Domain.RuleSystems;
using NodaTime;

namespace DmTool.Application.Compendium;

public sealed class ContentPackRetirements(
    ICompendiumRepository compendium,
    IBookContentRepository books,
    IContentPackRepository packs,
    RuleSystemDirectory ruleSystems,
    RulePluginSelection plugins,
    ContentPackWriteLock writeLock,
    ContentPackImporter importer,
    MigrationRuns migrationRuns,
    IClock clock)
{
    internal async Task<IReadOnlyList<ContentPackResponse>> DescribeAsync(
        IReadOnlyList<ContentPack> described, string locale, CancellationToken cancellationToken)
    {
        var systems = await ruleSystems.LoadAsync(cancellationToken);
        var counts = await compendium.CountByPackAndTypeAsync(cancellationToken);
        var definitions = new Dictionary<RuleSystemId, EntryTypeDefinitions>();
        foreach (var systemId in described.Select(pack => pack.SystemId).Distinct())
        {
            definitions[systemId] = EntryTypeDefinitions.Of(await plugins.ResolveAsync(systemId, null, cancellationToken));
        }

        return
        [
            .. described.Select(pack => ContentPackResponse.From(
                pack,
                systems,
                locale,
                definitions[pack.SystemId].Describe(counts.GetValueOrDefault(pack.Id) ?? ReadOnlyDictionary<string, EntryCount>.Empty))),
        ];
    }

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

        var response = await SaveAsync(pack.Retire(clock.GetCurrentInstant()), locale, cancellationToken);
        await EnsureRunAsync(pack, cancellationToken);
        return response;
    }

    internal async Task<ContentPackResponse> RestoreAsync(string id, string locale, CancellationToken cancellationToken)
    {
        using var held = await writeLock.AcquireAsync(cancellationToken);
        var pack = await LoadAsync(id, cancellationToken);
        pack.EnsureCanBeRestored();
        await EnsureReplacementsFitAsync(pack, cancellationToken);

        await MarkAsync(pack.Id, retiredAt: null, cancellationToken);

        var response = await SaveAsync(pack.Restore(clock.GetCurrentInstant()), locale, cancellationToken);
        await EnsureRunAsync(pack, cancellationToken);
        return response;
    }

    private Task EnsureRunAsync(ContentPack pack, CancellationToken cancellationToken) =>
        migrationRuns.EnsureForReplacementsAsync(
            pack.SystemId, new ReplacementCause(pack.Id.Value, pack.Version), cancellationToken);

    private async Task EnsureReplacementsFitAsync(ContentPack pack, CancellationToken cancellationToken)
    {
        PackEntry[] restored =
        [
            .. (await compendium.ListByPackAsync(pack.Id, cancellationToken))
                .Select(entry => (entry.Id, Layer: entry.LayerOf(pack.Id)!))
                .Where(entry => entry.Layer.RemovedAt is null)
                .Select(entry => new PackEntry(
                    entry.Id, $"the content pack {pack.Id}", entry.Layer.Replaces, entry.Layer.Rules.RollTable)),
        ];
        var findings = await importer.CheckAcrossPacksAsync(
            pack.SystemId,
            restored,
            new HashSet<ContentPackId> { pack.Id },
            includeInstalledPlugin: true,
            cancellationToken);
        if (findings.Problems.Count > 0)
        {
            throw new InvalidInputException(
                $"The content pack {pack.Id} cannot be restored: {string.Join("; ", findings.Problems)}.");
        }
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
        return (await DescribeAsync([pack], locale, cancellationToken))[0];
    }

    private async Task<ContentPack> LoadAsync(string id, CancellationToken cancellationToken) =>
        await FindAsync(id, cancellationToken)
        ?? throw new ReferenceNotFoundException($"The content pack '{id}' is not installed.");

    private async Task<ContentPack?> FindAsync(string id, CancellationToken cancellationToken) =>
        ContentPackId.TryFrom(id, out var packId) ? await packs.FindByIdAsync(packId, cancellationToken) : null;
}
