using DmTool.Application.Abstractions.Images;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Cleanup;

public sealed class CleanupRestorer(
    ICompendiumEntryStore entries,
    IRetiredBookSectionStore sections,
    IContentPackRepository packs,
    IRulePluginRepository plugins,
    IImageStore images,
    EntryReplacementCatalog catalog,
    FacetRefresh facets)
{
    internal async Task RestoreAsync(JournaledCleanup cleanup, CancellationToken cancellationToken)
    {
        HashSet<ContentPackId> active =
            [.. (await packs.ListAsync(cancellationToken)).Where(pack => !pack.IsRetired).Select(pack => pack.Id)];

        foreach (var restored in cleanup.Items.OfType<CleanedUpImages>())
        {
            await images.RestoreAsync(restored.Ids, cancellationToken);
        }

        foreach (var entry in cleanup.Items.OfType<CleanedUpEntry>())
        {
            await entries.RestoreMissingLayersAsync(
                entry.Id,
                [.. entry.Layers.Where(layer => layer.RetiredAt is null || !active.Contains(layer.PackId))],
                cancellationToken);
        }

        await sections.RestoreMissingAsync(
            [
                .. cleanup.Items.OfType<CleanedUpSection>()
                    .Select(item => item.Section)
                    .Where(item => !active.Contains(item.Section.PackId)),
            ],
            cancellationToken);

        // After its content, so that it can be restored only when nothing is missing
        foreach (var pack in cleanup.Items.OfType<CleanedUpPack>())
        {
            await RestoreAsync(pack, cleanup, cancellationToken);
        }

        var systems = new HashSet<RuleSystemId>();
        foreach (var plugin in cleanup.Items.OfType<CleanedUpPlugin>().Select(item => item.Plugin))
        {
            await plugins.RestoreAsync(plugin, cancellationToken);
            systems.Add(plugin.Manifest.SystemId);
        }

        catalog.Invalidate();
        foreach (var systemId in systems)
        {
            await facets.RunAsync(systemId, cancellationToken);
        }
    }

    private async Task RestoreAsync(CleanedUpPack pack, JournaledCleanup cleanup, CancellationToken cancellationToken)
    {
        var current = await packs.FindByIdAsync(pack.Former.Id, cancellationToken);
        var isUnchanged = pack.IsDeleted
            ? current is null
            : current is { IsRetired: true } && current.Retirement!.CleanedUpAt == cleanup.StartedAt;
        if (isUnchanged)
        {
            await packs.SaveAsync(pack.Former, cancellationToken);
        }
    }
}
