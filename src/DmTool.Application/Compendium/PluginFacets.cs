using System.Collections.Concurrent;
using System.Text.Json;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Compendium;

internal sealed class PluginFacets
{
    private static readonly ConcurrentDictionary<string, PluginFacets> Parsed = new(StringComparer.Ordinal);

    private readonly HashSet<(string Type, string Key)> _declared;

    private PluginFacets(IReadOnlyList<FacetDefinition> definitions)
    {
        Definitions = definitions;
        _declared = [.. definitions.Select(definition => (definition.Type, definition.Key))];
    }

    public static PluginFacets None { get; } = new([]);

    public IReadOnlyList<FacetDefinition> Definitions { get; }

    public static PluginFacets Of(RulePlugin? plugin) =>
        plugin is null ? None : Parsed.GetOrAdd(plugin.ContentHash, _ => Parse(plugin.Pack));

    public IReadOnlyList<FacetDefinition> With(IEnumerable<FacetDefinition> ofThePack) =>
        [.. Definitions, .. ofThePack.Where(definition => !_declared.Contains((definition.Type, definition.Key)))];

    private static PluginFacets Parse(string pack)
    {
        using var document = JsonDocument.Parse(pack);
        return new PluginFacets(FacetReader.ReadDefinitions(document.RootElement));
    }
}
