using DmTool.Domain.Compendium;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record EntryVariantDocument(
    string Source,
    SourceKind Kind,
    Dictionary<string, string>? Name,
    Dictionary<string, string> Description)
{
    public static EntryVariantDocument From(EntryVariant variant) =>
        new(variant.Source, variant.Kind, LocalizedTexts.ToDocument(variant.Name), LocalizedTexts.ToDocument(variant.Description)!);

    public EntryVariant ToVariant() =>
        new(Source, Kind, LocalizedTexts.FromDocument(Name), LocalizedTexts.FromDocument(Description)!);
}
