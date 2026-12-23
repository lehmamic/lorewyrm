using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using Microsoft.Extensions.Logging;

namespace DmTool.Application.Compendium;

public sealed partial class FacetRefresh(
    ICompendiumRepository compendium, IContentPackRepository packs, RulePluginSelection plugins, ILogger<FacetRefresh> logger)
{
    internal async Task RunAsync(RuleSystemId systemId, CancellationToken cancellationToken)
    {
        var (plugin, _) = await plugins.ResolveLatestForSystemAsync(systemId, cancellationToken);
        var facets = PluginFacets.Of(plugin);
        var definitions = (await packs.ListAsync(cancellationToken))
            .Where(pack => pack.SystemId == systemId)
            .ToDictionary(pack => pack.Id, pack => facets.With(pack.Facets));

        var changed = (await compendium.ListBySystemAsync(systemId, cancellationToken))
            .Select(entry => Refresh(entry, layer => definitions.GetValueOrDefault(layer.PackId, facets.Definitions)))
            .OfType<CompendiumEntry>()
            .ToArray();
        if (changed.Length == 0)
        {
            return;
        }

        await compendium.SaveAsync(changed, cancellationToken);
        LogRefreshed(systemId.Value, changed.Length);
    }

    private static CompendiumEntry? Refresh(CompendiumEntry entry, Func<EntryLayer, IReadOnlyList<FacetDefinition>> definitionsOf)
    {
        var layers = entry.Layers
            .Select(layer => layer with { Facets = FacetReader.ReadValues(entry.Type, layer.Rules.Data, definitionsOf(layer)).Facets })
            .ToArray();

        return layers.Zip(entry.Layers).All(pair => pair.First.Facets.SequenceEqual(pair.Second.Facets))
            ? null
            : new CompendiumEntry(entry.Id, layers);
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "The filter values of {Count} compendium entries of {SystemId} were updated.")]
    private partial void LogRefreshed(string systemId, int count);
}
