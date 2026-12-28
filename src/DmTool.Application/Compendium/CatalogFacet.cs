using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Compendium;

internal sealed class CatalogFacet
{
    private readonly FacetDeclaration _first;
    private readonly Dictionary<string, (LocalizedText Text, string OriginalLanguage)> _labels = new(StringComparer.Ordinal);
    private readonly List<string> _labelled = [];

    public CatalogFacet(IEnumerable<FacetDeclaration> declarations)
    {
        FacetDeclaration[] ordered = [.. declarations];
        _first = ordered[0];
        EntryType = ordered.Select(declaration => declaration.Definition.EntryType).FirstOrDefault(type => type is not null);
        foreach (var declaration in ordered)
        {
            foreach (var value in declaration.Definition.Values)
            {
                if (_labels.TryAdd(value.Value, (value.Label, declaration.OriginalLanguage)))
                {
                    _labelled.Add(value.Value);
                }
            }
        }
    }

    public RuleSystemId SystemId => _first.SystemId;

    public string Type => _first.Definition.Type;

    public string Key => _first.Definition.Key;

    public string? EntryType { get; }

    public IReadOnlyList<string> LabelledValues => _labelled;

    public string Label(string locale) => _first.Definition.Label.Resolve(locale, _first.OriginalLanguage).Text;

    public string ValueLabel(string value, string locale) =>
        _labels.TryGetValue(value, out var label) ? label.Text.Resolve(locale, label.OriginalLanguage).Text : value;
}
