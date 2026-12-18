using DmTool.Domain.Compendium;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record FacetValueLabelDocument(string Value, Dictionary<string, string> Label)
{
    public static FacetValueLabelDocument From(FacetValueLabel value) => new(value.Value, LocalizedTexts.ToDocument(value.Label)!);

    public FacetValueLabel ToLabel() => new(Value, LocalizedTexts.FromDocument(Label)!);
}
