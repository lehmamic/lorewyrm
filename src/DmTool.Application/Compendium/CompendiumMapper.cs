using DmTool.Domain.Compendium;
using Riok.Mapperly.Abstractions;

namespace DmTool.Application.Compendium;

[Mapper]
internal static partial class CompendiumMapper
{
    public static CompendiumEntryResponse ToResponse(
        this CompendiumEntry entry, SourceAccess access, string locale, FacetLabels labels, RarityLabels rarities)
    {
        var text = entry.SelectText(access);
        var name = text.Name.Resolve(locale, entry.OriginalLanguage);
        var description = text.Description?.Resolve(locale, entry.OriginalLanguage);
        var rules = entry.SelectRules(access);
        var image = entry.ShowsImage(access) ? entry.Image : null;

        return new CompendiumEntryResponse(
            entry.Id.Value,
            entry.SystemId.Value,
            entry.Type,
            entry.Id.Slug,
            entry.PackId.Value,
            name.Text,
            description?.Text,
            description?.Language ?? name.Language,
            text.Restricted,
            entry.IsRemoved,
            text.Source,
            [.. entry.Sources.Select(ToResponse)],
            text.Restricted ? [] : entry.Tags,
            image?.ImageId.Value,
            image?.Alt?.Resolve(locale, entry.OriginalLanguage).Text,
            image?.Credit,
            rules.Data,
            rules.Choices,
            rules.Grants,
            rules.Rolls,
            rules.Progression,
            rules.Prerequisites,
            rules.Params,
            rules.Capacity,
            entry.SchemaVersion,
            labels.Of(entry, access),
            rarities.Of(entry, access));
    }

    public static partial CompendiumEntrySourceResponse ToResponse(this EntrySource source);

    private static string MapKind(SourceKind kind) => kind == SourceKind.Book ? "book" : "srd";
}
