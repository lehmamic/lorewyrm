using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Compendium;

internal sealed record CatalogFacet(RuleSystemId SystemId, FacetDefinition Definition, string OriginalLanguage)
{
    public string Label(string locale) => Definition.Label.Resolve(locale, OriginalLanguage).Text;

    public string ValueLabel(string value, string locale) =>
        Definition.Values.FirstOrDefault(candidate => candidate.Value == value)?.Label.Resolve(locale, OriginalLanguage).Text
        ?? value;
}
