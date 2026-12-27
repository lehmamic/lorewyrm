using DmTool.Domain.Compendium;
using MongoDB.Bson.Serialization.Attributes;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record EntryVariantDocument(
    string Source,
    SourceKind Kind,
    Dictionary<string, string>? Name,
    Dictionary<string, string> Description,
    [property: BsonIgnoreIfNull] Dictionary<string, string>? Summary = null,
    [property: BsonIgnoreIfNull] Dictionary<string, List<string>>? WordForms = null,
    [property: BsonIgnoreIfNull] Dictionary<string, List<string>>? ListForms = null)
{
    public static EntryVariantDocument From(EntryVariant variant) =>
        new(
            variant.Source,
            variant.Kind,
            LocalizedTexts.ToDocument(variant.Name),
            LocalizedTexts.ToDocument(variant.Description)!,
            LocalizedTexts.ToDocument(variant.Summary),
            EntryFormsDocuments.ToDocument(variant.Forms.WordForms),
            EntryFormsDocuments.ToDocument(variant.Forms.ListForms));

    public EntryVariant ToVariant() =>
        new(
            Source,
            Kind,
            LocalizedTexts.FromDocument(Name),
            LocalizedTexts.FromDocument(Description)!,
            LocalizedTexts.FromDocument(Summary))
        {
            Forms = EntryFormsDocuments.FromDocument(WordForms, ListForms),
        };
}
