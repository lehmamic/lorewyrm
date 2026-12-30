using DmTool.Domain.Compendium;

namespace DmTool.Infrastructure.Persistence.Compendium;

// Why: keys contain dots, so they are stored as a list and not as the fields of a document
internal sealed record ValueLabelDocument(string Key, Dictionary<string, string> Label)
{
    public static ValueLabelDocument From(ValueLabel value) => new(value.Key, LocalizedTexts.ToDocument(value.Label)!);

    public ValueLabel ToLabel() => new(Key, LocalizedTexts.FromDocument(Label)!);
}
