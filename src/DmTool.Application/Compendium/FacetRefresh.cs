using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using Microsoft.Extensions.Logging;

namespace DmTool.Application.Compendium;

public sealed partial class FacetRefresh(
    ICompendiumRepository compendium,
    CompendiumEntryLookup lookup,
    IContentPackRepository packs,
    RulePluginSelection plugins,
    ILogger<FacetRefresh> logger)
{
    internal async Task RunAsync(RuleSystemId systemId, CancellationToken cancellationToken)
    {
        await RefreshFacetsAsync(systemId, cancellationToken);
        await compendium.RefreshSortValuesAsync(systemId, cancellationToken);
    }

    private async Task RefreshFacetsAsync(RuleSystemId systemId, CancellationToken cancellationToken)
    {
        var (plugin, _) = await plugins.ResolveLatestForSystemAsync(systemId, cancellationToken);
        var facets = PluginFacets.Of(plugin);
        var definitions = (await packs.ListAsync(cancellationToken))
            .Where(pack => pack.SystemId == systemId)
            .ToDictionary(pack => pack.Id, pack => facets.With(pack.Facets));

        IReadOnlyList<FacetDefinition> DefinitionsOf(ContentPackId packId) => definitions.GetValueOrDefault(packId, facets.Definitions);

        string[] types = [.. definitions.Values.Append(facets.Definitions).SelectMany(of => of).Select(definition => definition.Type).Distinct()];
        CompendiumEntryId[] outdated =
        [
            .. (await compendium.ListFacetDataAsync(systemId, types, cancellationToken))
                .Where(entry => entry.Layers.Any(layer =>
                    !layer.Facets.SequenceEqual(FacetReader.ReadValues(entry.Id, layer.Data, DefinitionsOf(layer.PackId)).Facets)))
                .Select(entry => entry.Id),
        ];
        if (outdated.Length == 0)
        {
            return;
        }

        CompendiumEntry[] changed =
        [
            .. (await lookup.FindStoredAsync(outdated, cancellationToken)).Values.Select(entry => Refresh(entry, DefinitionsOf)),
        ];
        await compendium.SaveAsync(changed, cancellationToken);
        LogRefreshed(systemId.Value, changed.Length);
    }

    private static CompendiumEntry Refresh(CompendiumEntry entry, Func<ContentPackId, IReadOnlyList<FacetDefinition>> definitionsOf) =>
        new(
            entry.Id,
            [
                .. entry.Layers.Select(layer => layer with
                {
                    Facets = FacetReader.ReadValues(entry.Id, layer.Rules.Data, definitionsOf(layer.PackId)).Facets,
                }),
            ]);

    [LoggerMessage(Level = LogLevel.Information, Message = "The filter values of {Count} compendium entries of {SystemId} were updated.")]
    private partial void LogRefreshed(string systemId, int count);
}
