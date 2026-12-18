using DmTool.Domain.Compendium;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record FacetDefinitionDocument(
    string Type, string Key, Dictionary<string, string> Label, List<FacetValueLabelDocument> Values)
{
    public static FacetDefinitionDocument From(FacetDefinition facet) =>
        new(facet.Type, facet.Key, LocalizedTexts.ToDocument(facet.Label)!, [.. facet.Values.Select(FacetValueLabelDocument.From)]);

    public FacetDefinition ToFacet() =>
        new(Type, Key, LocalizedTexts.FromDocument(Label)!, [.. Values.Select(value => value.ToLabel())]);
}
