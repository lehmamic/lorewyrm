using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Compendium;

public sealed class FacetCatalog(IContentPackRepository packs, RulePluginSelection plugins)
{
    internal async Task<FacetLabels> LoadAsync(
        IEnumerable<RuleSystemId> systemIds, string locale, CancellationToken cancellationToken)
    {
        var systems = systemIds.ToHashSet();
        var declarations = new List<FacetDeclaration>();
        foreach (var systemId in systems)
        {
            var (plugin, _) = await plugins.ResolveLatestForSystemAsync(systemId, cancellationToken);
            declarations.AddRange(PluginFacets.Of(plugin).Definitions
                .Select(definition => new FacetDeclaration(systemId, definition, LocalizedText.Fallback)));
        }

        declarations.AddRange((await packs.ListAsync(cancellationToken))
            .Where(pack => systems.Contains(pack.SystemId))
            .OrderBy(pack => pack.Id.Value, StringComparer.Ordinal)
            .SelectMany(pack => pack.Facets.Select(definition => new FacetDeclaration(pack.SystemId, definition, pack.OriginalLanguage))));

        return new FacetLabels(
            [
                .. declarations
                    .GroupBy(declaration => (declaration.SystemId, declaration.Definition.Type, declaration.Definition.Key))
                    .Select(group => new CatalogFacet(group)),
            ],
            locale);
    }
}
